import { git } from "./run.js";
import type { Exec, GitOutcome } from "./types.js";

const conflictsIn = async (exec: Exec, cwd: string, signal?: AbortSignal) => {
	const result = await git(
		exec,
		["diff", "--name-only", "--diff-filter=U"],
		cwd,
		signal,
	);

	return result.stdout
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line.length > 0);
};

// On failure: report the conflicting files, then abort the operation.
export const outcomeOf = async (
	exec: Exec,
	command: "rebase" | "revert",
	result: { ok: boolean; output: string },
	cwd: string,
	signal?: AbortSignal,
): Promise<GitOutcome> => {
	if (result.ok) {
		return { ok: true };
	}

	const conflicts = await conflictsIn(exec, cwd, signal);

	await git(exec, [command, "--abort"], cwd, signal);

	return { ok: false, conflicts, output: result.output };
};
