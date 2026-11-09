import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import { Delivery } from "../settings/index.js";
import { mergeEffect } from "./merge.js";
import type { Ports } from "./ports.js";

// Today's routes.
const merge = (ports: Ports) =>
	mergeEffect(ports, { done: StageName.Done, reverify: StageName.Verifying });

const data = {
	taskId: "t1",
	repoPath: "/repo",
	worktreePath: "/wt",
	branch: "gaffer/abc-1",
};
const reason = (result: {
	data?: (latest: typeof data) => { reason?: string | null };
}) => result.data?.(data).reason;

describe("merge", () => {
	it("verifies again when the branch moved after the review", async () => {
		const review = {
			reviewedSha: "old",
			commits: [],
			diffStat: "",
			verify: [],
		};
		const git = fakeGit();
		const ports = fakePorts({ git });

		const result = await merge(ports).run(fakeContext({ ...data, review }));

		expect(result.goto).toBe(StageName.Verifying);
		expect(git.rebaseOnto).not.toHaveBeenCalled();
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining("branch changed"),
		);
	});

	it("merges once and notes once when replayed", async () => {
		const git = fakeGit();
		const ports = fakePorts({ git });
		const context = fakeContext(data);

		await merge(ports).run(context);
		await merge(ports).run(context.rerun());

		expect(git.fastForward).toHaveBeenCalledTimes(1);
		expect(ports.comment).toHaveBeenCalledTimes(1);
	});

	it("is one at a time on main", () => {
		expect(merge(fakePorts())).toMatchObject({ limit: 1, group: "main" });
	});

	it("fast-forwards, records the shas and removes the worktree", async () => {
		const headOf = vi
			.fn()
			.mockResolvedValueOnce("base0000")
			.mockResolvedValueOnce("merged11");
		const git = fakeGit({ headOf });
		const ports = fakePorts({ git });

		const result = await merge(ports).run(fakeContext(data));

		expect(result.goto).toBe(StageName.Done);
		expect(result.data?.(data)).toMatchObject({
			baseSha: "base0000",
			mergedSha: "merged11",
			mergedBranch: "main",
			reason: null,
		});
		expect(git.removeWorktree).toHaveBeenCalledWith(
			"/repo",
			"/wt",
			expect.anything(),
		);
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			"Gaffer: merged merged1 to main",
		);
	});

	it("parks the task on a rebase conflict", async () => {
		const git = fakeGit({
			rebaseOnto: vi.fn(async () => ({
				ok: false as const,
				conflicts: ["a.txt"],
				output: "",
			})),
		});

		const result = await merge(fakePorts({ git })).run(fakeContext(data));

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(reason(result)).toBe("merge conflict in: a.txt");
	});

	it("parks the task when checks fail after the rebase", async () => {
		const git = fakeGit({
			run: vi.fn(async () => ({ ok: false, code: 1, stdout: "", output: "" })),
		});

		const result = await merge(fakePorts({ git })).run(fakeContext(data));

		expect(reason(result)).toBe("verify failed after rebase (tests)");
	});

	it.each([
		[
			"not on base",
			{ branchOf: vi.fn(async () => "dev") },
			"main checkout is not on main",
		],
		["dirty", { isClean: vi.fn(async () => false) }, "main checkout is dirty"],
	])(
		"parks the task when the main checkout is %s",
		async (_name, overrides, message) => {
			const git = fakeGit(overrides);

			const result = await merge(fakePorts({ git })).run(fakeContext(data));

			expect(reason(result)).toBe(message);
			expect(git.fastForward).not.toHaveBeenCalled();
		},
	);

	it("retries when main moved, then gives up after pushAttempts", async () => {
		let moves = 0;
		const git = fakeGit({
			headOf: vi.fn(async () => `sha${moves++}`),
			fastForward: vi.fn(async () => ({ ok: false, output: "not ff" })),
		});

		const result = await merge(fakePorts({ git })).run(fakeContext(data));

		expect(git.rebaseOnto).toHaveBeenCalledTimes(3);
		expect(reason(result)).toBe("main kept moving; gave up after 3 attempts");
	});

	it("parks the task when the fast-forward fails and main did not move", async () => {
		const git = fakeGit({
			fastForward: vi.fn(async () => ({ ok: false, output: "diverged\n" })),
		});

		const result = await merge(fakePorts({ git })).run(fakeContext(data));

		expect(reason(result)).toBe("fast-forward failed: diverged");
	});

	it("parks the task before any git call when settings cannot be read", async () => {
		const git = fakeGit();
		const ports = fakePorts({
			git,
			settings: () => {
				throw new Error("settings of project ABC are not set");
			},
		});

		const result = await merge(ports).run(
			fakeContext({
				...data,
				review: { reviewedSha: "x", commits: [], diffStat: "", verify: [] },
			}),
		);

		expect(reason(result)).toBe("merge: settings of project ABC are not set");
		expect(git.headOf).not.toHaveBeenCalled();
		expect(git.rebaseOnto).not.toHaveBeenCalled();
		expect(git.run).not.toHaveBeenCalled();
	});

	it("reads settings once over several attempts and merges onto the project's base", async () => {
		let moves = 0;
		const headOf = vi.fn(async () => (moves++ < 2 ? `sha${moves}` : "same"));
		const git = fakeGit({
			headOf,
			fastForward: vi
				.fn()
				.mockResolvedValueOnce({ ok: false, output: "not ff" })
				.mockResolvedValue({ ok: true, output: "" }),
			branchOf: vi.fn(async () => "dev"),
		});
		const getter = vi.fn(() => ({ ...fakeSettings, base: "dev" }));

		const result = await merge(fakePorts({ git, settings: getter })).run(
			fakeContext(data),
		);

		expect(getter).toHaveBeenCalledTimes(1);
		expect(git.rebaseOnto).toHaveBeenCalledTimes(2);
		expect(git.rebaseOnto).toHaveBeenCalledWith(
			"/wt",
			"dev",
			expect.anything(),
		);
		expect(result.data?.(data)).toMatchObject({ mergedBranch: "dev" });
	});

	it("parks the task without a repo or branch", async () => {
		const result = await merge(fakePorts()).run(fakeContext({ taskId: "t1" }));

		expect(result.goto).toBe(StageName.NeedsHuman);
	});
});

describe("merge params", () => {
	it("goes to the given done and reverify stages", async () => {
		const review = {
			reviewedSha: "old",
			commits: [],
			diffStat: "",
			verify: [],
		};
		const effect = mergeEffect(fakePorts(), {
			done: "shipped",
			reverify: "recheck",
		});

		expect((await effect.run(fakeContext(data))).goto).toBe("shipped");
		expect((await effect.run(fakeContext({ ...data, review }))).goto).toBe(
			"recheck",
		);
	});
});

describe("merge with delivery pr (ADR 0042)", () => {
	const pr = { ...fakeSettings, delivery: Delivery.Pr };
	const routed = (ports: Ports) =>
		mergeEffect(ports, {
			done: StageName.Done,
			reverify: StageName.Verifying,
			pr: "pr_opening",
		});

	it("goes to the PR stage and merges nothing", async () => {
		const git = fakeGit();
		const ports = fakePorts({ git, settings: () => pr });

		const result = await routed(ports).run(fakeContext(data));

		expect(result.goto).toBe("pr_opening");
		expect(git.rebaseOnto).not.toHaveBeenCalled();
		expect(git.fastForward).not.toHaveBeenCalled();
		expect(git.removeWorktree).not.toHaveBeenCalled();
	});

	it("still verifies again when the branch moved after the review", async () => {
		const review = {
			reviewedSha: "old",
			commits: [],
			diffStat: "",
			verify: [],
		};
		const ports = fakePorts({ settings: () => pr });

		const result = await routed(ports).run(fakeContext({ ...data, review }));

		expect(result.goto).toBe(StageName.Verifying);
	});

	it("refuses to merge locally when the flow has no PR stage", async () => {
		const git = fakeGit();
		const ports = fakePorts({ git, settings: () => pr });

		const result = await merge(ports).run(fakeContext(data));

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.(data).reason).toContain("merge.pr");
		expect(git.fastForward).not.toHaveBeenCalled();
	});

	it("ignores the PR stage when delivery is merge", async () => {
		const git = fakeGit();
		const ports = fakePorts({ git });

		const result = await routed(ports).run(fakeContext(data));

		expect(result.goto).toBe(StageName.Done);
		expect(git.fastForward).toHaveBeenCalled();
	});
});
