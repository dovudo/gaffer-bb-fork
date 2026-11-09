import { describe, expect, it } from "vitest";
import { fakeGit } from "../../test/fakes/git.js";
import { createPr, findPr, preflight, pushBranch } from "./gh.js";

const signal = new AbortController().signal;
const ok = (stdout: string) => ({ ok: true, code: 0, stdout, output: stdout });
const failed = (output: string, code = 1) => ({
	ok: false,
	code,
	stdout: "",
	output,
});
const view = JSON.stringify({
	url: "https://github.com/a/b/pull/4",
	number: 4,
	state: "MERGED",
	mergeCommit: { oid: "abc" },
	baseRefName: "main",
});

describe("findPr", () => {
	it("reads the PR as gh reports it", async () => {
		const git = fakeGit({ exec: async () => ok(view) });

		expect(await findPr(git, "/wt", "gaffer/ABC-1", signal)).toEqual({
			url: "https://github.com/a/b/pull/4",
			number: 4,
			state: "MERGED",
			mergeSha: "abc",
			base: "main",
		});
	});

	it("is null when the branch has no PR, an error for anything else", async () => {
		const none = fakeGit({
			exec: async () => failed('no pull requests found for branch "x"'),
		});
		const down = fakeGit({ exec: async () => failed("dial tcp: timeout") });
		const junk = fakeGit({ exec: async () => ok("not json") });

		expect(await findPr(none, "/wt", "x", signal)).toBeNull();
		expect(await findPr(down, "/wt", "x", signal)).toEqual({
			error: "gh pr view failed: dial tcp: timeout",
		});
		expect(await findPr(junk, "/wt", "x", signal)).toMatchObject({
			error: expect.stringContaining("unintelligible answer"),
		});
	});
});

describe("createPr", () => {
	const input = { base: "main", head: "h", title: "T", body: "B" };

	it("passes the arguments without a shell and reads the PR back", async () => {
		const calls: string[][] = [];
		const git = fakeGit({
			exec: async (_file, args) => {
				calls.push(args);

				return args[1] === "create" ? ok("url") : ok(view);
			},
		});

		await createPr(git, "/wt", input, signal);

		expect(calls[0]).toEqual([
			"pr",
			"create",
			"--base",
			"main",
			"--head",
			"h",
			"--title",
			"T",
			"--body",
			"B",
		]);
		expect(calls[1]?.slice(0, 3)).toEqual(["pr", "view", "h"]);
	});

	it("an 'already exists' refusal reuses the existing PR", async () => {
		const git = fakeGit({
			exec: async (_file, args) =>
				args[1] === "create"
					? failed('a pull request for branch "h" already exists')
					: ok(view),
		});

		expect(await createPr(git, "/wt", input, signal)).toMatchObject({
			number: 4,
		});
	});

	it("any other create failure is an error", async () => {
		const git = fakeGit({ exec: async () => failed("boom") });

		expect(await createPr(git, "/wt", input, signal)).toEqual({
			error: "gh pr create failed: boom",
		});
	});
});

describe("preflight and push", () => {
	it("checks gh, the remote and the login, in that order, and stops at the first problem", async () => {
		const seen: string[] = [];
		const git = fakeGit({
			exec: async (file, args) => {
				seen.push(`${file} ${args[0]}`);

				return file === "git" ? failed("fatal: no such remote") : ok("v");
			},
		});

		expect(await preflight(git, "/wt", "origin", "b", signal)).toMatchObject({
			error: expect.stringContaining('has no remote "origin"'),
		});
		expect(seen).toEqual(["gh --version", "git remote"]);
	});

	it("pushes with -u to the remote", async () => {
		const calls: string[][] = [];
		const git = fakeGit({
			exec: async (_file, args) => {
				calls.push(args);

				return ok("");
			},
		});

		expect(await pushBranch(git, "/wt", "origin", "b", signal)).toEqual({
			ok: true,
		});
		expect(calls[0]).toEqual(["push", "-u", "origin", "b"]);
	});
});
