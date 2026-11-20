import { execFileSync } from "node:child_process";
import {
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	addDetachedWorktree,
	advanceBranch,
	aheadCount,
	branchOf,
	checkedOutAt,
	commitAll,
	commitLines,
	createBranch,
	ensureWorktree,
	fastForward,
	headOf,
	isClean,
	isDirty,
	numstat,
	realExec,
	rebaseOnto,
	removeWorktree,
	revertRange,
} from "../../src/git/index.js";

const sh = (cwd: string, ...args: string[]) =>
	execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@t", ...args], {
		cwd,
		encoding: "utf8",
	}).trim();

let root = "";
let repo = "";

const commitFile = (cwd: string, name: string, text: string) => {
	writeFileSync(path.join(cwd, name), text);
	sh(cwd, "add", "-A");
	sh(cwd, "commit", "-m", `${name}: ${text}`);
};

beforeEach(() => {
	root = mkdtempSync(path.join(tmpdir(), "gaffer-git-"));
	repo = path.join(root, "repo");
	sh(root, "init", "-b", "main", repo);
	commitFile(repo, "a.txt", "one\n");
});

afterEach(() => {
	rmSync(root, { recursive: true, force: true });
});

describe("worktree and inspect", () => {
	it("creates, reuses and removes a worktree and reports its changes", async () => {
		const wt = path.join(root, "wt", "ABC-1");

		expect(
			await ensureWorktree(realExec, repo, wt, "gaffer/abc-1", "main"),
		).toEqual({ reused: false });
		expect(
			await ensureWorktree(realExec, repo, wt, "gaffer/abc-1", "main"),
		).toEqual({ reused: true });

		writeFileSync(path.join(wt, "b.txt"), "x\ny\n");
		expect(await isDirty(realExec, wt)).toBe(true);
		await commitAll(realExec, wt, "add b");

		expect(await isDirty(realExec, wt)).toBe(false);
		expect(await aheadCount(realExec, wt, "main")).toBe(1);
		expect((await commitLines(realExec, wt, "main"))[0]).toMatch(/add b$/);
		expect(await numstat(realExec, wt, "main")).toEqual([
			{ path: "b.txt", added: 2, deleted: 0 },
		]);
		expect(await headOf(realExec, repo, "gaffer/abc-1")).toBe(
			sh(wt, "rev-parse", "HEAD"),
		);

		expect(await removeWorktree(realExec, repo, wt)).toBe(true);
		expect(await headOf(realExec, repo, "nope")).toBeNull();
	});
});

describe("reviewer checkout", () => {
	it("links the builder's installed dependencies into the detached copy", async () => {
		const wt = path.join(root, "wt");
		const copy = path.join(root, "review");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		mkdirSync(path.join(wt, "node_modules", ".bin"), { recursive: true });
		mkdirSync(path.join(wt, "node_modules", "dep", "node_modules"), {
			recursive: true,
		});
		mkdirSync(path.join(wt, "miniapp", "node_modules"), { recursive: true });
		mkdirSync(path.join(wt, ".venv", "bin"), { recursive: true });
		writeFileSync(path.join(wt, "node_modules", ".bin", "vitest"), "x");

		await addDetachedWorktree(realExec, wt, copy, sh(wt, "rev-parse", "HEAD"));

		expect(lstatSync(path.join(copy, "node_modules")).isSymbolicLink()).toBe(
			true,
		);
		expect(
			readFileSync(path.join(copy, "node_modules", ".bin", "vitest"), "utf8"),
		).toBe("x");
		expect(
			lstatSync(path.join(copy, "miniapp", "node_modules")).isSymbolicLink(),
		).toBe(true);
		expect(lstatSync(path.join(copy, ".venv")).isSymbolicLink()).toBe(true);
		expect(sh(copy, "status", "--porcelain")).toBe("");
	});
});

describe("reviewer checkout over a leftover directory", () => {
	it("replaces a directory that is not a worktree any more", async () => {
		const wt = path.join(root, "wt");
		const copy = path.join(root, "review");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		mkdirSync(path.join(copy, "node_modules", ".vitest-cache"), {
			recursive: true,
		});
		writeFileSync(path.join(copy, "node_modules", ".vitest-cache", "x"), "x");

		await addDetachedWorktree(realExec, wt, copy, sh(wt, "rev-parse", "HEAD"));

		expect(sh(copy, "rev-parse", "HEAD")).toBe(sh(wt, "rev-parse", "HEAD"));
		expect(sh(copy, "status", "--porcelain")).toBe("");
	});
});

describe("reviewer checkout with an install command", () => {
	it("installs in the copy and links only the Python environment", async () => {
		const wt = path.join(root, "wt");
		const copy = path.join(root, "review");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		mkdirSync(path.join(wt, "node_modules"), { recursive: true });
		mkdirSync(path.join(wt, ".venv", "bin"), { recursive: true });

		await addDetachedWorktree(
			realExec,
			wt,
			copy,
			sh(wt, "rev-parse", "HEAD"),
			undefined,
			"mkdir -p node_modules && touch node_modules/own",
		);

		expect(lstatSync(path.join(copy, "node_modules")).isSymbolicLink()).toBe(
			false,
		);
		expect(lstatSync(path.join(copy, "node_modules", "own")).isFile()).toBe(
			true,
		);
		expect(lstatSync(path.join(copy, ".venv")).isSymbolicLink()).toBe(true);
	});

	it("falls back to the builder's dependencies when the install fails", async () => {
		const wt = path.join(root, "wt");
		const copy = path.join(root, "review");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		mkdirSync(path.join(wt, "node_modules"), { recursive: true });

		await addDetachedWorktree(
			realExec,
			wt,
			copy,
			sh(wt, "rev-parse", "HEAD"),
			undefined,
			"exit 1",
		);

		expect(lstatSync(path.join(copy, "node_modules")).isSymbolicLink()).toBe(
			true,
		);
	});
});

describe("merge and revert", () => {
	it("rebases, fast-forwards and reverts the range", async () => {
		const wt = path.join(root, "wt");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		commitFile(wt, "b.txt", "b\n");
		commitFile(repo, "c.txt", "c\n");

		expect(await rebaseOnto(realExec, wt, "main")).toEqual({ ok: true });
		const base = sh(repo, "rev-parse", "main");

		expect(await branchOf(realExec, repo)).toBe("main");
		expect(await isClean(realExec, repo)).toBe(true);
		expect((await fastForward(realExec, repo, "gaffer/t")).ok).toBe(true);

		const merged = sh(repo, "rev-parse", "main");

		expect(merged).not.toBe(base);
		expect(await revertRange(realExec, repo, base, merged)).toEqual({
			ok: true,
		});
		expect(sh(repo, "ls-files")).not.toContain("b.txt");
	});

	it("leaves a branch that already contains base as it is, merges included", async () => {
		const wt = path.join(root, "wt");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		// The remote base moves on with a merge and a change both sides touch.
		sh(repo, "checkout", "-q", "-b", "side");
		commitFile(repo, "a.txt", "side\n");
		sh(repo, "checkout", "-q", "main");
		commitFile(repo, "a.txt", "main\n");
		sh(repo, "branch", "upstream", "main");
		sh(repo, "checkout", "-q", "upstream");
		try {
			sh(repo, "merge", "-q", "side");
		} catch {
			writeFileSync(path.join(repo, "a.txt"), "merged\n");
			sh(repo, "add", "-A");
			sh(repo, "commit", "-q", "-m", "merge side");
		}
		sh(repo, "checkout", "-q", "main");
		sh(repo, "reset", "-q", "--hard", "HEAD~1");
		// The builder took the moved base in and added its work.
		sh(wt, "merge", "-q", "--ff-only", "upstream");
		commitFile(wt, "b.txt", "b\n");
		const head = sh(wt, "rev-parse", "HEAD");

		expect(await rebaseOnto(realExec, wt, "main")).toEqual({ ok: true });
		expect(sh(wt, "rev-parse", "HEAD")).toBe(head);
		expect((await fastForward(realExec, repo, "gaffer/t")).ok).toBe(true);
		expect(sh(repo, "rev-parse", "main")).toBe(head);
	});

	it("aborts a conflicting rebase and names the files", async () => {
		const wt = path.join(root, "wt");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		commitFile(wt, "a.txt", "mine\n");
		commitFile(repo, "a.txt", "theirs\n");

		const result = await rebaseOnto(realExec, wt, "main");

		expect(result).toMatchObject({ ok: false, conflicts: ["a.txt"] });
		expect(sh(wt, "status", "--porcelain")).toBe("");
		expect(readFileSync(path.join(wt, "a.txt"), "utf8")).toBe("mine\n");
	});

	it("refuses a fast-forward when main moved", async () => {
		const wt = path.join(root, "wt");
		await ensureWorktree(realExec, repo, wt, "gaffer/t", "main");
		commitFile(wt, "b.txt", "b\n");
		commitFile(repo, "c.txt", "c\n");

		expect((await fastForward(realExec, repo, "gaffer/t")).ok).toBe(false);
	});

	it("leaves the main checkout alone when a revert conflicts", async () => {
		const base = sh(repo, "rev-parse", "main");
		commitFile(repo, "a.txt", "two\n");
		const merged = sh(repo, "rev-parse", "main");
		commitFile(repo, "a.txt", "three\n");

		const result = await revertRange(realExec, repo, base, merged);

		expect(result).toMatchObject({ ok: false, conflicts: ["a.txt"] });
		expect(await isClean(realExec, repo)).toBe(true);
	});
});

describe("realExec", () => {
	it("keeps stdout apart from stderr and does not use a shell for git", async () => {
		const result = await realExec("git", ["rev-parse", "nope;echo hi"], repo);

		expect(result.ok).toBe(false);
		expect(result.stdout).toBe("nope;echo hi\n");
		expect(result.output).toContain("nope");
	});

	it("reads stdout of a shell command on its own", async () => {
		const result = await realExec(
			"bash",
			["-c", "echo out; echo err >&2"],
			repo,
		);

		expect(result.stdout).toBe("out\n");
		expect(result.output).toContain("err");
	});

	it("kills the whole process group and rejects on abort", async () => {
		const pidFile = path.join(root, "child.pid");
		const controller = new AbortController();
		const running = realExec(
			"bash",
			["-c", `sleep 60 & echo $! > '${pidFile}'; wait`],
			repo,
			controller.signal,
		);

		await vi.waitFor(() => expect(readFileSync(pidFile, "utf8")).not.toBe(""));
		controller.abort(new Error("cancelled"));

		await expect(running).rejects.toThrow("cancelled");

		const pid = Number(readFileSync(pidFile, "utf8"));

		await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow());
	});

	it("rejects at once when already aborted", async () => {
		const controller = new AbortController();

		controller.abort(new Error("gone"));

		await expect(realExec("true", [], repo, controller.signal)).rejects.toThrow(
			"gone",
		);
	});
});

describe("a goal's branch (ADR 0075)", () => {
	it("is made once from a base, says where it is checked out, and moves only forward from what was read", async () => {
		expect(
			await createBranch(realExec, repo, "gaffer/goal-abc-1", "main"),
		).toBe(true);
		expect(
			await createBranch(realExec, repo, "gaffer/goal-abc-1", "main"),
		).toBe(false);
		expect(await checkedOutAt(realExec, repo, "gaffer/goal-abc-1")).toBeNull();
		expect(await checkedOutAt(realExec, repo, "main")).toBe(
			sh(repo, "rev-parse", "--show-toplevel"),
		);

		const wt = path.join(root, "wt", "ABC-2");

		await ensureWorktree(
			realExec,
			repo,
			wt,
			"gaffer/abc-2",
			"gaffer/goal-abc-1",
		);
		commitFile(wt, "b.txt", "two\n");

		expect(
			await advanceBranch(realExec, repo, "gaffer/goal-abc-1", "gaffer/abc-2"),
		).toMatchObject({ ok: true });
		expect(await headOf(realExec, repo, "gaffer/goal-abc-1")).toBe(
			sh(wt, "rev-parse", "HEAD"),
		);
		expect(sh(repo, "rev-parse", "--abbrev-ref", "HEAD")).toBe("main");
		expect(await isClean(realExec, repo)).toBe(true);

		// main moved on its own: not a fast-forward of the goal's branch, refused and nothing moves
		commitFile(repo, "c.txt", "three\n");
		const before = await headOf(realExec, repo, "gaffer/goal-abc-1");

		expect(
			await advanceBranch(realExec, repo, "gaffer/goal-abc-1", "main"),
		).toMatchObject({ ok: false });
		expect(await headOf(realExec, repo, "gaffer/goal-abc-1")).toBe(before);
	});
});
