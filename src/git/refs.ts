import { git, gitOut } from "./run.js";
import type { Exec } from "./types.js";

export const revParse = (
	exec: Exec,
	ref: string,
	cwd: string,
	signal?: AbortSignal,
) => gitOut(exec, ["rev-parse", ref], cwd, signal);

// The commit a ref points to, or null when it does not exist.
export const headOf = async (
	exec: Exec,
	cwd: string,
	ref: string,
	signal?: AbortSignal,
) => {
	const result = await git(
		exec,
		["rev-parse", "--verify", `${ref}^{commit}`],
		cwd,
		signal,
	);

	return result.ok ? result.stdout.trim() : null;
};
