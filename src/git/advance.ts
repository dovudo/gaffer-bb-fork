import { headOf } from "./refs.js";
import { git } from "./run.js";
import type { Exec } from "./types.js";

// Where `branch` is checked out (the main checkout or a worktree), or null when nowhere.
export const checkedOutAt = async (
	exec: Exec,
	repoPath: string,
	branch: string,
	signal?: AbortSignal,
): Promise<string | null> => {
	const result = await git(
		exec,
		["worktree", "list", "--porcelain"],
		repoPath,
		signal,
	);
	let path: string | null = null;

	for (const line of result.stdout.split("\n")) {
		if (line.startsWith("worktree ")) {
			path = line.slice("worktree ".length);
		} else if (line === `branch refs/heads/${branch}`) {
			return path;
		}
	}

	return null;
};

// Fast-forwards `target`, a branch that is not checked out, to `source` (ADR 0075: a goal's branch). The ref
// moves only from the commit it was read at (update-ref with the old value), so a concurrent move fails instead
// of being lost; anything but a fast-forward is refused.
export const advanceBranch = async (
	exec: Exec,
	repoPath: string,
	target: string,
	source: string,
	signal?: AbortSignal,
): Promise<{ ok: boolean; output: string }> => {
	const from = await headOf(exec, repoPath, target, signal);
	const to = await headOf(exec, repoPath, source, signal);

	if (!from || !to) {
		return { ok: false, output: `no commit for ${from ? source : target}` };
	}

	const ancestor = await git(
		exec,
		["merge-base", "--is-ancestor", from, to],
		repoPath,
		signal,
	);

	if (!ancestor.ok) {
		return { ok: false, output: `${source} is not ahead of ${target}` };
	}

	const moved = await git(
		exec,
		["update-ref", `refs/heads/${target}`, to, from],
		repoPath,
		signal,
	);

	return { ok: moved.ok, output: moved.output };
};

// Makes `branch` at `from` unless it exists; true when it was made.
export const createBranch = async (
	exec: Exec,
	repoPath: string,
	branch: string,
	from: string,
	signal?: AbortSignal,
): Promise<boolean> => {
	if (await headOf(exec, repoPath, branch, signal)) {
		return false;
	}

	const made = await git(exec, ["branch", branch, from], repoPath, signal);

	if (!made.ok) {
		throw new Error(`git branch ${branch} ${from}: ${made.output.trim()}`);
	}

	return true;
};
