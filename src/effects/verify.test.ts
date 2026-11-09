import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { verifyEffect } from "./verify.js";

// Today's routes.
const verify = (ports: Ports) =>
	verifyEffect(ports, { pass: StageName.Review, retry: StageName.Building });

const data = { taskId: "t1", worktreePath: "/wt/ABC-1" };
const failing = {
	run: vi.fn(async () => ({
		ok: false,
		code: 1,
		stdout: "",
		output: "1 failed",
	})),
};

describe("verify", () => {
	it("passes to review with the review attached", async () => {
		const result = await verify(fakePorts()).run(fakeContext(data));
		const next = result.data?.({ taskId: "t1" });

		expect(result.goto).toBe(StageName.Review);
		expect(next?.review).toEqual({
			reviewedSha: "abc1234567",
			commits: ["abc1234 work"],
			diffStat: "a | 1 +",
			verify: [{ name: "tests", ok: true, output: "" }],
		});
	});

	it("parks the task without running checks when settings cannot be read", async () => {
		const git = fakeGit();
		const ports = fakePorts({
			git,
			settings: () => {
				throw new Error("settings of project ABC are not set");
			},
		});

		const result = await verify(ports).run(fakeContext(data));

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.({ taskId: "t1" }).reason).toBe(
			"verify failed: settings of project ABC are not set",
		);
		expect(git.isDirty).not.toHaveBeenCalled();
		expect(git.run).not.toHaveBeenCalled();
	});

	it("uses the project's checks, base and attempts, and replays the snapshot", async () => {
		const git = fakeGit(failing);
		const getter = vi.fn(() => ({
			...fakeSettings,
			base: "dev",
			maxAttempts: 1,
			verify: [{ name: "lint", run: "npm run lint" }],
		}));
		const ports = fakePorts({ git, settings: getter });
		const context = fakeContext(data);

		const result = await verify(ports).run(context);
		await verify(ports).run(context.rerun());

		expect(git.aheadCount).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"dev",
			expect.anything(),
		);
		expect(git.run).toHaveBeenCalledWith(
			"npm run lint",
			"/wt/ABC-1",
			expect.anything(),
		);
		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(getter).toHaveBeenCalledTimes(1);
	});

	it("commits leftovers first", async () => {
		const git = fakeGit({ isDirty: vi.fn(async () => true) });

		await verify(fakePorts({ git })).run(fakeContext(data));

		expect(git.commitAll).toHaveBeenCalledWith(
			"/wt/ABC-1",
			"gaffer: commit agent changes",
			expect.anything(),
		);
	});

	it("sends a first failure back to building with the reason", async () => {
		const result = await verify(fakePorts({ git: fakeGit(failing) })).run(
			fakeContext(data),
		);
		const next = result.data?.({ taskId: "t1" });

		expect(result.goto).toBe(StageName.Building);
		expect(next?.attempts).toBe(1);
		expect(next?.reason).toBe("verify failed: tests: 1 failed");
	});

	it("parks the task when attempts run out", async () => {
		const result = await verify(fakePorts({ git: fakeGit(failing) })).run(
			fakeContext({ ...data, attempts: 1 }),
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.({ taskId: "t1" }).reason).toBe(
			"verify failed after 2 attempts: tests: 1 failed",
		);
	});

	it("treats no commits as a failure without running checks", async () => {
		const git = fakeGit({ aheadCount: vi.fn(async () => 0) });

		const result = await verify(fakePorts({ git })).run(fakeContext(data));

		expect(git.run).not.toHaveBeenCalled();
		expect(result.goto).toBe(StageName.Building);
		expect(result.data?.({ taskId: "t1" }).reason).toBe(
			"verify failed: no commits ahead of main",
		);
	});

	it("parks the task without a worktree or on a git error", async () => {
		const missing = await verify(fakePorts()).run(
			fakeContext({ taskId: "t1" }),
		);
		const broken = await verify(
			fakePorts({
				git: fakeGit({
					isDirty: vi.fn(async () => {
						throw new Error("boom");
					}),
				}),
			}),
		).run(fakeContext(data));

		expect(missing.data?.({ taskId: "t1" }).reason).toBe(
			"verify failed: the task has no worktree",
		);
		expect(broken.goto).toBe(StageName.NeedsHuman);
		expect(broken.data?.({ taskId: "t1" }).reason).toBe("verify failed: boom");
	});
});

describe("verify params", () => {
	it("goes to the given pass and retry stages", async () => {
		const targets = { pass: "qa", retry: "fix" };
		const passed = verifyEffect(fakePorts(), targets);
		const failed = verifyEffect(fakePorts({ git: fakeGit(failing) }), targets);

		expect((await passed.run(fakeContext(data))).goto).toBe("qa");
		expect((await failed.run(fakeContext(data))).goto).toBe("fix");
	});
});
