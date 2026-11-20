import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { join } from "node:path";
import { readGoal, readPrStatus } from "../../src/goals/index.js";
import { groupByLane } from "../../src/ui/index.js";
import { createE2e, type E2e, planOf } from "./e2e-world.js";

const git = (cwd: string, ...args: string[]) =>
	execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@t", ...args], {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();

// The e2e world (real git, a bare remote, the fake gh) for a project whose goals have their own branch
// (ADR 0075): tasks merge locally, a person approves each one, the PR self-check is on.
export const goalWorld = (settings: Record<string, unknown> = {}) => {
	const w = createE2e({
		settings: {
			delivery: "merge",
			autoApprove: "off",
			goalDelivery: "pr",
			...settings,
		},
		prWatch: {},
	});

	w.gh.update((state) => {
		state.bare = w.bare;
	});

	return w;
};

// A goal planned with these tasks and approved to start; returns its key.
export const approvedGoal = async (
	w: E2e,
	text: string,
	deps: Record<string, string[]>,
) => {
	w.world.planAgent = ({ tool }) => {
		tool(planOf(deps));

		return "idle";
	};
	await w.pass();
	const key = await w.goal(text);

	await w.act(key, "approvePlanStart");

	return key;
};

// The builder commits, goes idle, the checks and the AI review pass, a person approves: the task merges.
export const finish = async (w: E2e, key: string, file?: string) => {
	w.agentCommit(key, file);
	await w.agentIdle(key, 1000);
	await w.act(key, "approve");
};

export const goalOf = (w: E2e, key: string) => {
	const record = readGoal(w.store, w.taskOf(key).id);

	if (!record) {
		throw new Error(`${key} has no goal branch`);
	}

	return record;
};

export const statusOf = (w: E2e, key: string) =>
	readPrStatus(w.store, w.taskOf(key).id);

export const headOf = (cwd: string, ref: string) => {
	try {
		return git(cwd, "rev-parse", "--verify", ref);
	} catch {
		return null;
	}
};

export const filesAt = (cwd: string, ref: string) =>
	git(cwd, "ls-tree", "--name-only", ref).split("\n");

// Someone merges the goal's PR on GitHub: the branch lands on the remote's main for real, gh says MERGED.
export const mergeOnGithub = (w: E2e, number: number) => {
	const scratch = mkdtempSync(join(w.dir, "hand-merge-"));
	const pr = w.gh.read().prs.find((item) => item.number === number);

	if (!pr) {
		throw new Error(`no PR #${number}`);
	}

	git(w.dir, "clone", "-q", w.bare, scratch);
	git(scratch, "merge", "--no-ff", "--no-edit", `origin/${pr.head}`);
	git(scratch, "push", "-q", "origin", "HEAD:main");
	const sha = git(scratch, "rev-parse", "HEAD");

	w.gh.update((state) => {
		for (const item of state.prs) {
			if (item.number === number) {
				item.state = "MERGED";
				item.mergeSha = sha;
			}
		}
	});

	return sha;
};

// The lane each card of the project sits in, as the board draws it.
export const lanesOf = async (w: E2e) => {
	const trackerId = w.project.id;
	const groups = groupByLane(
		await w.board.layout({ trackerId }),
		await w.board.board({ trackerId }),
	);

	return Object.fromEntries(
		groups.flatMap((group) => group.rows.map((row) => [row.key, group.id])),
	);
};

export const ghOf = (w: E2e, verb: string) =>
	w.ghCalls().filter((call) => call.startsWith(verb));
export const pushesOf = (w: E2e) =>
	w.execCalls.filter((call) => call.file === "git" && call.args[0] === "push");
