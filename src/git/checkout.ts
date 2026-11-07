import { git } from "./run.js";
import type { Exec } from "./types.js";

// Tracked changes only: untracked files do not block a fast-forward unless they collide.
export const isClean = async (
	exec: Exec,
	cwd: string,
	signal?: AbortSignal,
) => {
	const result = await git(
		exec,
		["status", "--porcelain", "--untracked-files=no"],
		cwd,
		signal,
	);

	return result.ok && result.stdout.trim() === "";
};

export const branchOf = async (
	exec: Exec,
	cwd: string,
	signal?: AbortSignal,
) => {
	const result = await git(
		exec,
		["symbolic-ref", "--short", "HEAD"],
		cwd,
		signal,
	);

	return result.ok ? result.stdout.trim() : null;
};
