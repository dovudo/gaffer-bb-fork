import type { Effect } from "gaffer";
import { type BoardData, resetEvaluation, StageName } from "../flow/index.js";
import { findPr, type Pr } from "../pr/index.js";
import type { Ports } from "./ports.js";
import { removeWorktree } from "./retry-worktree.js";
import { type Run, say } from "./say.js";
import { needsHuman } from "./shared.js";
import type { CheckPrParams } from "./types.js";

const stateData = (pr: Pr) => (latest: BoardData) => ({
	...latest,
	prUrl: pr.url,
	prNumber: pr.number,
	prState: pr.state,
});

// The PR is merged: record the commit, drop the working copy, and finish.
const merged = async (ports: Ports, run: Run, pr: Pr, done: string) => {
	const sha = pr.mergeSha?.slice(0, 7);

	await say(ports, run, `PR #${pr.number} merged${sha ? ` (${sha})` : ""}`);

	const left = await run.step("remove worktree", (signal) =>
		removeWorktree(ports, run.task.data, signal),
	);

	if (left) {
		await say(ports, run, `working copy not removed: ${left}`);
	}

	return {
		data: (latest: BoardData) => ({
			...resetEvaluation(stateData(pr)(latest)),
			mergedSha: pr.mergeSha,
			mergedBranch: pr.base,
			baseSha: null,
			reason: null,
		}),
		goto: done,
	};
};

// "Check the PR": asks gh for the state. Merged goes to `done`, closed without a merge to needs_human,
// open stays. It writes nothing on a plain open PR, so a second click changes nothing. Steps: pr: view,
// then note and remove worktree when merged.
export const checkPrEffect = (
	ports: Ports,
	{ done }: CheckPrParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { repoPath, branch, prUrl } = run.task.data;
		// The repository, not the worktree: the working copy may already be gone.
		const ref = prUrl ?? branch;
		const cwd = repoPath;

		if (!ref || !cwd) {
			return needsHuman("the task has no PR or branch to check");
		}

		const pr = await run.step("pr: view", (signal) =>
			findPr(ports.git, cwd, ref, signal),
		);

		if (pr === null) {
			return needsHuman(`PR for ${ref} not found: open it again`);
		}

		if ("error" in pr) {
			return needsHuman(`PR check: ${pr.error}`);
		}

		if (pr.state === "MERGED") {
			return merged(ports, run, pr, done);
		}

		if (pr.state === "CLOSED") {
			const reason = `PR #${pr.number} was closed without merging (${pr.url}): reopen it or cancel the task`;

			await say(ports, run, reason);

			return {
				data: (latest) => ({ ...stateData(pr)(latest), reason }),
				goto: StageName.NeedsHuman,
			};
		}

		return { data: stateData(pr) };
	},
});
