import { describe, expect, it } from "vitest";
import { fakeExec } from "../../test/fakes/exec.js";
import { headOf, revParse } from "./refs.js";
import { ensureWorktree, removeWorktree } from "./worktree.js";

describe("ensureWorktree", () => {
	it("adds the worktree with -B when the path is not one yet", async () => {
		const { exec, commands } = fakeExec({
			"abbrev-ref": { ok: false },
		});

		const result = await ensureWorktree(
			exec,
			"/repo",
			"/wt/ABC-1",
			"gaffer/abc-1",
			"main",
		);

		expect(result).toEqual({ reused: false });
		expect(commands).toEqual([
			"git 'rev-parse' '--abbrev-ref' 'HEAD'",
			"git 'worktree' 'prune'",
			"git 'worktree' 'add' '-B' 'gaffer/abc-1' '/wt/ABC-1' 'main'",
		]);
	});

	it("reuses an existing worktree", async () => {
		const { exec, commands } = fakeExec({ "abbrev-ref": { output: "b\n" } });

		expect(await ensureWorktree(exec, "/repo", "/wt", "b", "main")).toEqual({
			reused: true,
		});
		expect(commands).toHaveLength(1);
	});

	it("recreates a worktree that is on another branch", async () => {
		const { exec, commands } = fakeExec({
			"abbrev-ref": { output: "other\n" },
		});

		expect(await ensureWorktree(exec, "/repo", "/wt", "b", "main")).toEqual({
			reused: false,
		});
		expect(commands).toEqual([
			"git 'rev-parse' '--abbrev-ref' 'HEAD'",
			"git 'worktree' 'remove' '--force' '/wt'",
			"git 'worktree' 'prune'",
			"git 'worktree' 'add' '-B' 'b' '/wt' 'main'",
		]);
	});

	it("throws with git's output when add fails", async () => {
		const { exec } = fakeExec({
			"abbrev-ref": { ok: false },
			add: { ok: false, output: "fatal: bad ref" },
		});

		await expect(ensureWorktree(exec, "/r", "/w", "b", "nope")).rejects.toThrow(
			"fatal: bad ref",
		);
	});
});

describe("worktree helpers", () => {
	it("removes with --force", async () => {
		const { exec, commands } = fakeExec();

		expect(await removeWorktree(exec, "/repo", "/wt")).toBe(true);
		expect(commands).toEqual(["git 'worktree' 'remove' '--force' '/wt'"]);
	});

	it("trims rev-parse output", async () => {
		const { exec } = fakeExec({ "rev-parse": { output: "abc\n" } });

		expect(await revParse(exec, "HEAD", "/wt")).toBe("abc");
	});

	it("returns null for a missing ref", async () => {
		const { exec, commands } = fakeExec({ "rev-parse": { ok: false } });

		expect(await headOf(exec, "/repo", "gone")).toBeNull();
		expect(commands[0]).toContain("'gone^{commit}'");
	});

	it("quotes single quotes in arguments", async () => {
		const { exec, commands } = fakeExec();

		await revParse(exec, "it's", "/wt");

		expect(commands[0]).toBe("git 'rev-parse' 'it'\\''s'");
	});
});
