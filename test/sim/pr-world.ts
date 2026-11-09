import { execFileSync } from "node:child_process";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Ports } from "../../src/effects/index.js";
import type { BoardData } from "../../src/flow/index.js";
import { bindGit, type Exec, realExec } from "../../src/git/index.js";
import { hostRun } from "../../src/remote/host-run.js";
import {
	type HostCall,
	portsOn,
	remoteMachines,
} from "../../src/remote/index.js";
import {
	Delivery,
	defaultSettings,
	type Settings,
} from "../../src/settings/index.js";
import { CommentKind } from "../../src/store/index.js";
import { fakeAgentPorts } from "../fakes/agent-ports.js";
import { ghFake } from "./pr-gh.js";

const REVIEW_AUTHOR = "Sol · AI review";

const git = (cwd: string, ...args: string[]) =>
	execFileSync("git", args, {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();

// A real repository with a local bare remote, a task worktree one commit ahead, and a fake `gh` on PATH.
export const createWorld = (options: { remote?: "machine" } = {}) => {
	const dir = mkdtempSync(join(tmpdir(), "gaffer-pr-"));
	const bare = join(dir, "remote.git");
	const repo = join(dir, "repo");
	const worktree = join(dir, "wt", "ABC-1");
	const branch = "gaffer/ABC-1";
	const identity = ["-c", "user.name=Test", "-c", "user.email=test@local"];

	mkdirSync(repo, { recursive: true });
	mkdirSync(join(dir, "wt"));
	git(dir, "init", "--bare", "-b", "main", bare);
	git(repo, "init", "-b", "main");
	git(repo, ...identity, "commit", "--allow-empty", "-m", "init");
	git(repo, "remote", "add", "origin", bare);
	git(repo, "push", "-u", "origin", "main");
	git(repo, "worktree", "add", "-b", branch, worktree, "main");
	writeFileSync(join(worktree, "sum.js"), "exports.sum = (a, b) => a + b;\n");
	git(worktree, "add", "-A");
	git(worktree, ...identity, "commit", "-m", "Add sum");

	const gh = ghFake(join(dir, "ghdir"));
	// A PATH that holds git and the fake gh only: a real gh on this machine must not answer.
	const bin = join(dir, "bin");
	mkdirSync(bin);
	symlinkSync(
		execFileSync("which", ["git"], { encoding: "utf8" }).trim(),
		join(bin, "git"),
	);
	const withGh = `${gh.dir}:${bin}:/usr/bin:/bin`;
	const withoutGh = `${bin}:/usr/bin:/bin`;
	const originalPath = process.env.PATH;
	process.env.PATH = withGh;

	const agent = fakeAgentPorts();
	const { store, task } = agent;
	const execCalls: { file: string; args: string[]; via: string }[] = [];
	const spy =
		(via: string): Exec =>
		async (file, args, cwd, signal) => {
			execCalls.push({ file, args, via });

			return realExec(file, args, cwd, signal);
		};
	const settings: Settings = {
		...defaultSettings,
		worktreeRoot: join(dir, "wt"),
		verify: [{ name: "tests", run: "true" }],
		delivery: Delivery.Pr,
	};
	const hostCalls: string[] = [];
	const host: HostCall = {
		run: async (input, call) => {
			hostCalls.push(JSON.stringify(input.program));

			return hostRun(input, call.signal ?? new AbortController().signal);
		},
		exists: async (path) => existsSync(path),
	};
	const machines = remoteMachines(host);
	const local = bindGit(spy("local"));
	const base: Ports = {
		...agent.ports,
		git: local,
		settings: () => settings,
		projects: {
			locate: async () => ({ key: "ABC-1", prefix: "ABC", repoPath: repo }),
		},
		comment: (taskId, body, author = "Gaffer") => {
			store.addComment({
				taskId,
				kind: CommentKind.System,
				authorName: author,
				body,
			});
		},
	};
	// On a "remote machine" every git and gh call goes through the host entry's runner; the local git is a trap.
	const ports: Ports =
		options.remote === "machine"
			? {
					...base,
					git: bindGit(async () => {
						throw new Error("local git must not be used for a remote project");
					}),
					route: (_taskId) => portsOn(base, "host_srv", machines),
				}
			: base;

	const dataOf = (): BoardData => ({
		taskId: task.id,
		repoPath: repo,
		worktreePath: worktree,
		branch,
		review: {
			reviewedSha: git(worktree, "rev-parse", "HEAD"),
			commits: ["Add sum"],
			diffStat: "sum.js | 1 +",
			verify: [{ name: "tests", ok: true, output: "" }],
		},
		aiVerdict: { sha: git(worktree, "rev-parse", "HEAD"), verdict: "passed" },
	});

	return {
		dir,
		repo,
		bare,
		worktree,
		branch,
		gh,
		ports,
		store,
		task,
		settings,
		execCalls,
		hostCalls,
		dataOf,
		pathWithoutGh: () => {
			process.env.PATH = withoutGh;
		},
		pathWithGh: () => {
			process.env.PATH = withGh;
		},
		sayAiReview: (text: string) => base.comment(task.id, text, REVIEW_AUTHOR),
		commitMore: (name: string) => {
			writeFileSync(join(worktree, name), `${name}\n`);
			git(worktree, "add", "-A");
			git(worktree, ...identity, "commit", "-m", `Add ${name}`);

			return git(worktree, "rev-parse", "HEAD");
		},
		remoteHead: () => git(bare, "rev-parse", branch),
		remoteHasBranch: () =>
			execFileSync("git", ["branch", "--list", branch], {
				cwd: bare,
				encoding: "utf8",
			}).trim() !== "",
		rejectPushes: () => {
			const hook = join(bare, "hooks", "pre-receive");
			writeFileSync(hook, "#!/bin/sh\necho 'protected by test' >&2\nexit 1\n");
			chmodSync(hook, 0o755);
		},
		removeOrigin: () => {
			git(repo, "remote", "remove", "origin");
		},
		pushes: () =>
			execCalls.filter((call) => call.file === "git" && call.args[0] === "push")
				.length,
		commentsOf: () =>
			store
				.listComments(task.id)
				.map((comment) => ({ author: comment.authorName, body: comment.body })),
		cleanup: () => {
			process.env.PATH = originalPath;
			rmSync(dir, { recursive: true, force: true });
		},
	};
};

export type World = ReturnType<typeof createWorld>;
