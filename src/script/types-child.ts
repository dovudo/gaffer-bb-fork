import type { ScriptResult } from "./types.js";

// The two ways a run ends.
export type Settle = {
	resolve: (result: ScriptResult) => void;
	reject: (reason: unknown) => void;
};

// What watchChild needs besides the child: the timer, the abort signal and how to end the run.
export type Watch = {
	timeoutMs: number;
	signal: AbortSignal;
	onTimeout: () => void;
	reject: Settle["reject"];
};

// A stream's kept tail while the child runs.
export type TailBuffer = { bytes: Uint8Array; truncated: boolean };

// The parts of a spawned child the runner uses; listener arguments are narrowed at run time.
export type ChildStream = {
	on(event: string, listener: (...args: unknown[]) => void): unknown;
	destroy(): void;
};

export type Child = {
	pid?: number | undefined;
	stdout: ChildStream;
	stderr: ChildStream;
	on(event: string, listener: (...args: unknown[]) => void): unknown;
};

// The process seam; stdio is always ignore, pipe, pipe; `node` runs scripts.
export type ScriptHost = {
	spawn: (
		file: string,
		args: string[],
		options: { cwd: string; env: Record<string, string>; detached: boolean },
	) => Child;
	kill: (pid: number) => void;
	env: Record<string, string | undefined>;
	node: string;
};
