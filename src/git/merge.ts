import { outcomeOf } from "./conflicts.js";
import { git, IDENTITY } from "./run.js";
import type { Exec } from "./types.js";

export const rebaseOnto = async (
	exec: Exec,
	worktreePath: string,
	base: string,
	signal?: AbortSignal,
) =>
	outcomeOf(
		exec,
		"rebase",
		await git(exec, [...IDENTITY, "rebase", base], worktreePath, signal),
		worktreePath,
		signal,
	);

// One revert commit per commit in base..merged, newest first.
export const revertRange = async (
	exec: Exec,
	repoPath: string,
	baseSha: string,
	mergedSha: string,
	signal?: AbortSignal,
) =>
	outcomeOf(
		exec,
		"revert",
		await git(
			exec,
			[...IDENTITY, "revert", "--no-edit", `${baseSha}..${mergedSha}`],
			repoPath,
			signal,
		),
		repoPath,
		signal,
	);

export const fastForward = async (
	exec: Exec,
	repoPath: string,
	branch: string,
	signal?: AbortSignal,
) => {
	const result = await git(
		exec,
		["merge", "--ff-only", branch],
		repoPath,
		signal,
	);

	return { ok: result.ok, output: result.output };
};
