// The variables a child gets from the plugin's env; the rest comes from the request.
export enum AllowedEnv {
	Path = "PATH",
	Home = "HOME",
	Lang = "LANG",
	TmpDir = "TMPDIR",
}

// A script's absolute file path (run with the plugin's node) or a shell command.
export type ScriptProgram = { scriptPath: string } | { command: string };

// `env` is added to the allowlisted host env; `maxBytes` caps each stream's kept tail.
export type ScriptRequest = {
	program: ScriptProgram;
	cwd: string;
	env: Record<string, string>;
	timeoutMs: number;
	maxBytes: number;
};

// The cleaned last bytes of one stream; `truncated` when earlier bytes were dropped.
export type Tail = { text: string; truncated: boolean };

// JSON-serializable, so it can be a durable step result.
export type ScriptResult =
	| {
			started: true;
			code: number | null;
			signal: string | null;
			timedOut: boolean;
			stdout: Tail;
			stderr: Tail;
	  }
	| { started: false; error: string };

// The port effects use. `run` rejects with the signal's reason on abort.
export type Scripts = {
	run: (request: ScriptRequest, signal: AbortSignal) => Promise<ScriptResult>;
	exists: (path: string) => Promise<boolean>;
};
