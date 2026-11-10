import type { Result } from "gaffer";
import { type BoardData, resetEvaluation } from "../flow/index.js";
import type { Settings } from "../settings/index.js";
import type { Paths } from "./merge-attempt.js";
import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";
import type { Shas } from "./types.js";

// The fast-forward landed: note it, drop the worktree, record the merge and its branch.
export const mergeDone = async (
	ports: Ports,
	run: Run,
	paths: Paths,
	settings: Settings,
	shas: Shas,
	done: string,
): Promise<Result<BoardData>> => {
	const { repoPath, worktreePath } = paths;
	const { baseSha, mergedSha } = shas;

	await say(ports, run, `merged ${mergedSha?.slice(0, 7)} to ${settings.base}`);
	await run.step("remove worktree", (signal) =>
		ports.git.removeWorktree(repoPath, worktreePath, signal),
	);

	return {
		data: (latest) => ({
			...resetEvaluation(latest),
			baseSha,
			mergedSha,
			mergedBranch: settings.base,
			reason: null,
		}),
		goto: done,
	};
};
