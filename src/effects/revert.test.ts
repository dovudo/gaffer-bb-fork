import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { revertEffect } from "./revert.js";

// Today's routes.
const revert = (ports: Ports) => revertEffect(ports, { stage: StageName.Todo });

const data = {
	taskId: "t1",
	repoPath: "/repo",
	baseSha: "aaa",
	mergedSha: "bbb",
};

describe("revert", () => {
	it("is one at a time on main", () => {
		expect(revert(fakePorts())).toMatchObject({
			limit: 1,
			group: "main",
		});
	});

	it("reverts the range and returns the task to todo", async () => {
		const git = fakeGit();

		const result = await revert(fakePorts({ git })).run(fakeContext(data));

		expect(git.revertRange).toHaveBeenCalledWith(
			"/repo",
			"aaa",
			"bbb",
			expect.anything(),
		);
		expect(result.goto).toBe(StageName.Todo);
		expect(result.data?.(data).mergedSha).toBeNull();
	});

	it("targets the recorded merge branch, not the current base", async () => {
		const git = fakeGit({ branchOf: vi.fn(async () => "dev") });
		const getter = vi.fn(() => {
			throw new Error("revert reads no settings");
		});
		const ports = fakePorts({ git, settings: getter });

		const legacy = await revert(ports).run(fakeContext(data));
		const onMain = await revert(ports).run(
			fakeContext({ ...data, mergedBranch: "main" }),
		);
		const onDev = await revert(ports).run(
			fakeContext({ ...data, mergedBranch: "dev" }),
		);

		expect(legacy.goto).toBeUndefined();
		expect(onMain.goto).toBeUndefined();
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining("main checkout is not on main"),
		);
		expect(onDev.goto).toBe(StageName.Todo);
		expect(onDev.data?.({ ...data, mergedBranch: "dev" })).toMatchObject({
			mergedSha: null,
			mergedBranch: null,
		});
		expect(git.revertRange).toHaveBeenCalledTimes(1);
		expect(getter).not.toHaveBeenCalled();
	});

	it("stays in done with a note on a conflict", async () => {
		const git = fakeGit({
			revertRange: vi.fn(async () => ({
				ok: false as const,
				conflicts: ["a"],
				output: "",
			})),
		});
		const ports = fakePorts({ git });

		const result = await revert(ports).run(fakeContext(data));

		expect(result.goto).toBeUndefined();
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			"Gaffer: revert conflicted in: a",
		);
	});

	it("stays in done when main is not ready or no merge is recorded", async () => {
		const git = fakeGit({ isClean: vi.fn(async () => false) });
		const ports = fakePorts({ git });

		expect((await revert(ports).run(fakeContext(data))).goto).toBeUndefined();
		expect(git.revertRange).not.toHaveBeenCalled();
		expect(
			(await revert(ports).run(fakeContext({ taskId: "t1" }))).goto,
		).toBeUndefined();
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			"Gaffer: nothing to revert: no merge recorded",
		);
	});
});

describe("revert params", () => {
	it("goes to the given stage after reverting", async () => {
		const effect = revertEffect(fakePorts(), { stage: "backlog" });

		expect((await effect.run(fakeContext(data))).goto).toBe("backlog");
	});
});
