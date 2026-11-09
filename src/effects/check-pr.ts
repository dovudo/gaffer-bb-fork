import type { Effect } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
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

	await say(ports, run, `PR #${pr.number} влит${sha ? ` (${sha})` : ""}`);

	const left = await run.step("remove worktree", (signal) =>
		removeWorktree(ports, run.task.data, signal),
	);

	if (left) {
		await say(ports, run, `рабочая копия не убрана: ${left}`);
	}

	return {
		data: (latest: BoardData) => ({
			...stateData(pr)(latest),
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
			return needsHuman("у задачи нет PR или ветки для проверки");
		}

		const pr = await run.step("pr: view", (signal) =>
			findPr(ports.git, cwd, ref, signal),
		);

		if (pr === null) {
			return needsHuman(`PR для ${ref} не найден: откройте его заново`);
		}

		if ("error" in pr) {
			return needsHuman(`проверка PR: ${pr.error}`);
		}

		if (pr.state === "MERGED") {
			return merged(ports, run, pr, done);
		}

		if (pr.state === "CLOSED") {
			const reason = `PR #${pr.number} закрыт без слияния (${pr.url}): откройте заново или отмените задачу`;

			await say(ports, run, reason);

			return {
				data: (latest) => ({ ...stateData(pr)(latest), reason }),
				goto: StageName.NeedsHuman,
			};
		}

		return { data: stateData(pr) };
	},
});
