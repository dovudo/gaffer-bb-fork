import type { Exec } from "./types.js";

export const IDENTITY = [
	"-c",
	"user.name=Gaffer",
	"-c",
	"user.email=gaffer@localhost",
];

export const git = (
	exec: Exec,
	args: string[],
	cwd: string,
	signal?: AbortSignal,
) => exec("git", args, cwd, signal);

// A shell command for the user's verify and install settings; custom effects use src/script.
export const shell = (
	exec: Exec,
	command: string,
	cwd: string,
	signal?: AbortSignal,
) => exec("bash", ["-c", command], cwd, signal);

// Trimmed stdout, or a throw with git's output.
export const gitOut = async (
	exec: Exec,
	args: string[],
	cwd: string,
	signal?: AbortSignal,
) => {
	const result = await git(exec, args, cwd, signal);

	if (!result.ok) {
		throw new Error(`git ${args.join(" ")}: ${result.output.trim()}`);
	}

	return result.stdout.trim();
};
