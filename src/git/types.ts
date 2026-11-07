// `stdout` alone is for parsing; `output` is stdout and stderr together, for people.
export type ExecResult = {
	ok: boolean;
	code: number | null;
	stdout: string;
	output: string;
};

// Runs a program with arguments (no shell) in a directory. A failure to run or a non-zero exit
// resolves with ok false; an abort rejects with the signal's reason.
export type Exec = (
	file: string,
	args: string[],
	cwd: string,
	signal?: AbortSignal,
) => Promise<ExecResult>;

// A rebase or revert that stopped: the files in conflict and git's output.
export type GitOutcome =
	| { ok: true }
	| { ok: false; conflicts: string[]; output: string };

export type FileChange = { path: string; added: number; deleted: number };
