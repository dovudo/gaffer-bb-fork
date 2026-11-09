import { git, gitOut } from "./run.js";
import type { Exec } from "./types.js";

// Reuse the worktree at `path`, or add it on `branch` reset to `base`.
export const ensureWorktree = async (
	exec: Exec,
	repoPath: string,
	path: string,
	branch: string,
	base: string,
	signal?: AbortSignal,
) => {
	const current = await git(
		exec,
		["rev-parse", "--abbrev-ref", "HEAD"],
		path,
		signal,
	);

	if (current.ok && current.stdout.trim() === branch) {
		return { reused: true };
	}

	if (current.ok) {
		await removeWorktree(exec, repoPath, path, signal);
	}

	await gitOut(exec, ["worktree", "prune"], repoPath, signal);
	await gitOut(
		exec,
		["worktree", "add", "-B", branch, path, base],
		repoPath,
		signal,
	);

	return { reused: false };
};

// A detached checkout of `sha` at `path`, replacing whatever was there; for read-only reviewers.
export const addDetachedWorktree = async (
	exec: Exec,
	repoPath: string,
	path: string,
	sha: string,
	signal?: AbortSignal,
) => {
	await git(exec, ["worktree", "remove", "--force", path], repoPath, signal);
	await gitOut(exec, ["worktree", "prune"], repoPath, signal);
	await gitOut(
		exec,
		["worktree", "add", "--detach", path, sha],
		repoPath,
		signal,
	);
};

export const removeWorktree = async (
	exec: Exec,
	repoPath: string,
	worktreePath: string,
	signal?: AbortSignal,
) =>
	(
		await git(
			exec,
			["worktree", "remove", "--force", worktreePath],
			repoPath,
			signal,
		)
	).ok;
