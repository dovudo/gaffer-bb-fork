import { describe, expect, it } from "vitest";
import { fakeExec } from "../../test/fakes/exec.js";
import { branchOf, isClean } from "./checkout.js";
import { fastForward, rebaseOnto, revertRange } from "./merge.js";

const IDENTITY_ARGS =
	"'-c' 'user.name=Gaffer' '-c' 'user.email=gaffer@localhost'";

describe("rebaseOnto", () => {
	const NOT_CONTAINED = { "'--is-ancestor'": { ok: false } };

	it("rebases a branch that does not contain base, without touching the conflict list", async () => {
		const { exec, commands } = fakeExec(NOT_CONTAINED);

		expect(await rebaseOnto(exec, "/wt", "main")).toEqual({ ok: true });
		expect(commands).toEqual([
			"git 'merge-base' '--is-ancestor' 'main' 'HEAD'",
			`git ${IDENTITY_ARGS} 'rebase' 'main'`,
		]);
	});

	it("leaves a branch that already contains base untouched", async () => {
		const { exec, commands } = fakeExec();

		expect(await rebaseOnto(exec, "/wt", "main")).toEqual({ ok: true });
		expect(commands).toEqual([
			"git 'merge-base' '--is-ancestor' 'main' 'HEAD'",
		]);
	});

	it("lists conflicting files, then aborts", async () => {
		const { exec, commands } = fakeExec({
			...NOT_CONTAINED,
			"'rebase' 'main'": { ok: false, output: "CONFLICT" },
			"--diff-filter=U": { output: "a.txt\n b.txt \n" },
		});

		expect(await rebaseOnto(exec, "/wt", "main")).toEqual({
			ok: false,
			conflicts: ["a.txt", "b.txt"],
			output: "CONFLICT",
		});
		expect(commands.at(-1)).toBe("git 'rebase' '--abort'");
	});
});

describe("revertRange", () => {
	it("reverts base..merged without editing", async () => {
		const { exec, commands } = fakeExec();

		expect(await revertRange(exec, "/repo", "aaa", "bbb")).toEqual({
			ok: true,
		});
		expect(commands).toEqual([
			`git ${IDENTITY_ARGS} 'revert' '--no-edit' 'aaa..bbb'`,
		]);
	});

	it("aborts on conflict", async () => {
		const { exec, commands } = fakeExec({
			"'revert' '--no-edit'": { ok: false },
			"--diff-filter=U": { output: "x\n" },
		});

		const result = await revertRange(exec, "/repo", "aaa", "bbb");

		expect(result).toMatchObject({ ok: false, conflicts: ["x"] });
		expect(commands.at(-1)).toBe("git 'revert' '--abort'");
	});
});

describe("main checkout", () => {
	it("fast-forwards only", async () => {
		const { exec, commands } = fakeExec({
			merge: { ok: false, output: "no ff" },
		});

		expect(await fastForward(exec, "/repo", "b")).toEqual({
			ok: false,
			output: "no ff",
		});
		expect(commands[0]).toBe("git 'merge' '--ff-only' 'b'");
	});

	it("is clean when tracked files are unchanged", async () => {
		const { exec, commands } = fakeExec();

		expect(await isClean(exec, "/repo")).toBe(true);
		expect(commands[0]).toBe(
			"git 'status' '--porcelain' '--untracked-files=no'",
		);
		expect(
			await isClean(fakeExec({ status: { output: " M a" } }).exec, "/repo"),
		).toBe(false);
	});

	it("names the branch, or null when detached", async () => {
		expect(
			await branchOf(
				fakeExec({ "symbolic-ref": { output: "main\n" } }).exec,
				"/repo",
			),
		).toBe("main");
		expect(
			await branchOf(fakeExec({ "symbolic-ref": { ok: false } }).exec, "/repo"),
		).toBeNull();
	});
});
