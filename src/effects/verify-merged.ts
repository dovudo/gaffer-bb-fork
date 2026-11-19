import type { Result } from "gaffer";
import { type BoardData, StageName } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";

// Nothing is ahead of the base, yet the branch has commits of its own since the task started (data.baseSha,
// the base when the worktree was made): its work reached the base through another branch. A branch the agent
// left as it was has none, and still fails as "no commits ahead".
export const mergedElsewhere = async (ports: Ports, run: Run, cwd: string) => {
	const { baseSha } = run.task.data;

	if (!baseSha) {
		return false;
	}

	const own = await run.step("own commits", (signal) =>
		ports.git.aheadCount(cwd, baseSha, signal),
	);

	return own > 0;
};

// Closes the task the way "Already merged" (markMerged, a notify block) does: a comment, then done.
export const closeMerged = async (
	ports: Ports,
	run: Run,
	base: string,
): Promise<Result<BoardData>> => {
	await say(
		ports,
		run,
		`this task's work is already in ${base} (merged elsewhere); closed it.`,
	);

	return {
		data: (latest) => ({ ...latest, reason: null }),
		goto: StageName.Done,
	};
};
