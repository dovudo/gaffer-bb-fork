import { outcomeOf } from "./conflicts.js";
import { git, IDENTITY } from "./run.js";
import type { Exec, GitOutcome } from "./types.js";

// Brings the branch on top of base. A branch that already contains base needs nothing: a plain `git rebase`
// would replay every commit it took in through a merge (dropping the merges) and conflict on work that is
// already in base, as when a builder rebased onto the remote base that has moved past the local one.
export const rebaseOnto = async (
	exec: Exec,
	worktreePath: string,
	base: string,
	signal?: AbortSignal,
): Promise<GitOutcome> => {
	const contains = await git(
		exec,
		["merge-base", "--is-ancestor", base, "HEAD"],
		worktreePath,
		signal,
	);

	if (contains.ok) {
		return { ok: true };
	}

	return outcomeOf(
		exec,
		"rebase",
		await git(exec, [...IDENTITY, "rebase", base], worktreePath, signal),
		worktreePath,
		signal,
	);
};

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
