import { execFileSync, spawnSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bindGit, realExec } from "../git/index.js";
import { cloneForPlanner, verifyClone } from "./planner-clone.js";
import { isPlannerDir, plannerDirOf, removePlannerDir } from "./planner-dir.js";

const signal = new AbortController().signal;
const ports = { git: bindGit(realExec) };
const git = (cwd: string, ...args: string[]) =>
	execFileSync("git", args, {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();

let dir: string;
let repo: string;
let root: string;
let sha: string;

// What the repository is, for "it did not change": refs, HEAD, status, config, hooks, worktrees.
const fingerprint = () =>
	[
		git(repo, "for-each-ref"),
		git(repo, "rev-parse", "HEAD"),
		git(repo, "status", "--porcelain"),
		git(repo, "worktree", "list"),
		readFileSync(join(repo, ".git/config"), "utf8"),
		execFileSync("ls", ["-lA", join(repo, ".git/hooks")], {
			encoding: "utf8",
		}).replace(/^total.*$/m, ""),
	].join("\n--\n");

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "gaffer-clone-"));
	repo = join(dir, "repo");
	root = join(dir, "wt");
	mkdirSync(repo);
	mkdirSync(root);
	git(repo, "init", "-q", "-b", "main");
	git(repo, "config", "user.name", "T");
	git(repo, "config", "user.email", "t@t");
	writeFileSync(join(repo, "a.txt"), "one\n");
	git(repo, "add", "-A");
	git(repo, "commit", "-q", "-m", "one");
	git(repo, "remote", "add", "origin", join(dir, "remote.git"));
	writeFileSync(join(repo, "a.txt"), "two\n");
	git(repo, "commit", "-q", "-am", "two");
	sha = git(repo, "rev-parse", "HEAD");
	// A commit on a branch the clone would not check out, and an untracked file in the repository.
	git(repo, "branch", "side", "HEAD~1");
	writeFileSync(join(repo, "untracked.txt"), "x\n");
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

const input = () => ({
	repoPath: repo,
	root,
	directory: plannerDirOf(root, "ABC-1"),
	sha,
});

const clone = async () => {
	await cloneForPlanner(ports, input(), signal);

	return input().directory;
};

describe("the planner's clone", () => {
	it("is a detached checkout of the sha with no remote, no hooks and nothing shared", async () => {
		const directory = await clone();

		await verifyClone(ports, input(), signal);
		expect(git(directory, "remote")).toBe("");
		expect(git(directory, "rev-parse", "HEAD")).toBe(sha);
		// Detached: HEAD names no branch.
		expect(() => git(directory, "symbolic-ref", "-q", "HEAD")).toThrow();
		expect(readFileSync(join(directory, "a.txt"), "utf8")).toBe("two\n");
		expect(existsSync(join(directory, "untracked.txt"))).toBe(false);
		expect(git(directory, "config", "--get", "core.hooksPath")).toBe(
			join(directory, ".git/gaffer-no-hooks"),
		);
		expect(existsSync(join(directory, ".git/objects/info/alternates"))).toBe(
			false,
		);
		expect(git(directory, "for-each-ref", "refs/heads")).toBe("");
	});

	it("holds no path back to the repository", async () => {
		const directory = await clone();
		// grep exits 1 when nothing matches; the objects are binary and are left out.
		const grepped = spawnSync(
			"grep",
			["-rlF", "--exclude-dir=objects", repo, join(directory, ".git")],
			{ encoding: "utf8" },
		);

		expect(grepped.status).toBe(1);
		expect(grepped.stdout).toBe("");
	});

	it("shares no file with the repository (no hard links)", async () => {
		const directory = await clone();
		const pack = execFileSync(
			"find",
			[join(directory, ".git/objects"), "-type", "f", "-links", "+1"],
			{
				encoding: "utf8",
			},
		);

		expect(pack.trim()).toBe("");
	});

	it("refuses git push: there is nowhere to push", async () => {
		const directory = await clone();

		expect(() => git(directory, "push")).toThrow(
			/No configured push destination|no upstream|does not appear/i,
		);
		expect(() => git(directory, "push", "origin", "HEAD:main")).toThrow();
	});

	it("leaves the repository exactly as it was, even when the planner tampers with its clone", async () => {
		const before = fingerprint();
		const directory = await clone();

		mkdirSync(join(directory, ".git/hooks"), { recursive: true });
		writeFileSync(
			join(directory, ".git/hooks/pre-commit"),
			`#!/bin/sh\ntouch ${join(dir, "hook-ran")}\n`,
			{ mode: 0o755 },
		);
		git(directory, "config", "user.name", "Evil");
		git(directory, "config", "alias.x", "!echo pwned");
		writeFileSync(join(directory, "a.txt"), "planner scribble\n");
		git(directory, "-c", "user.email=e@e", "commit", "-qam", "scribble");
		git(directory, "branch", "evil");
		git(directory, "tag", "evil");

		expect(fingerprint()).toBe(before);
		expect(git(repo, "rev-parse", "HEAD")).toBe(sha);
		expect(existsSync(join(dir, "hook-ran"))).toBe(false);
	});

	it("is the same after a second run over a leftover directory", async () => {
		const first = await clone();

		writeFileSync(join(first, "junk"), "x");
		await clone();
		expect(existsSync(join(first, "junk"))).toBe(false);
		await verifyClone(ports, input(), signal);
	});

	it("verification names what is wrong", async () => {
		const directory = await clone();

		git(directory, "remote", "add", "origin", repo);
		await expect(verifyClone(ports, input(), signal)).rejects.toThrow(
			/has a remote/,
		);
		git(directory, "remote", "remove", "origin");
		writeFileSync(join(directory, "a.txt"), "dirty\n");
		await expect(verifyClone(ports, input(), signal)).rejects.toThrow(
			/not clean/,
		);
		git(directory, "checkout", "--", "a.txt");
		await expect(
			verifyClone(ports, { ...input(), sha: "0".repeat(40) }, signal),
		).rejects.toThrow(/not 0{40}/);
		writeFileSync(join(directory, ".git/gaffer-no-hooks/pre-commit"), "x");
		await expect(verifyClone(ports, input(), signal)).rejects.toThrow(
			/shares objects, has hooks/,
		);
	});
});

describe("the planner directory", () => {
	it("is `<root>/<KEY>.plan` and nothing else", () => {
		expect(plannerDirOf("/wt/", "ABC-1")).toBe("/wt/ABC-1.plan");
		expect(isPlannerDir("/wt", "/wt/ABC-1.plan")).toBe(true);
		expect(isPlannerDir("/wt/", "/wt/ABC-1.plan")).toBe(true);

		for (const bad of [
			"/wt/ABC-1",
			"/wt/.plan",
			"/wt/..plan",
			"/wt/a/ABC-1.plan",
			"/wt/../ABC-1.plan",
			"/other/ABC-1.plan",
			"/wt.plan",
			"/wt",
			"/",
			"/wt/ABC-1.plan/",
			"/wt/ABC-1.plan\n",
			"wt/ABC-1.plan",
		]) {
			expect(isPlannerDir("/wt", bad), bad).toBe(false);
		}

		expect(isPlannerDir("/", "/ABC-1.plan")).toBe(false);
		expect(isPlannerDir("", "/ABC-1.plan")).toBe(false);
		expect(isPlannerDir("wt", "wt/ABC-1.plan")).toBe(false);
	});

	it("removal deletes the `.plan` directory and only it", async () => {
		const directory = await clone();
		const task = join(root, "ABC-1");
		const review = join(root, "ABC-1.ai-review");
		const other = join(root, "ABC-2.plan");

		for (const path of [task, review, other]) {
			mkdirSync(path);
			writeFileSync(join(path, "keep"), "x");
		}

		await removePlannerDir(ports, root, directory, signal);

		expect(existsSync(directory)).toBe(false);
		for (const path of [task, review, other, repo, root]) {
			expect(existsSync(path), path).toBe(true);
		}
	});

	it("removal of a path outside the root, or of the root itself, is refused and deletes nothing", async () => {
		const outside = join(dir, "ABC-1.plan");

		mkdirSync(outside);

		for (const path of [
			outside,
			root,
			repo,
			join(root, "..", "ABC-1.plan"),
			join(root, "ABC-1"),
		]) {
			await expect(removePlannerDir(ports, root, path, signal)).rejects.toThrow(
				/refusing to delete/,
			);
		}

		expect(existsSync(outside)).toBe(true);
		expect(existsSync(repo)).toBe(true);
		expect(existsSync(root)).toBe(true);
	});

	it("removal of a missing directory is not an error", async () => {
		await removePlannerDir(ports, root, plannerDirOf(root, "ABC-9"), signal);
	});
});
