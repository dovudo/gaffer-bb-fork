// How the engine runs a check detached on the project's machine (ADR 0089).
export type Detached = {
	// The plugin setting detachedChecks; off runs checks as one host call, as before.
	on: () => Promise<boolean>;
	sleep: (ms: number, signal?: AbortSignal) => Promise<void>;
	// Between two polls of a running check.
	pollMs: number;
	// How long polls may lose the link before the check's step reports the lost link (and the task waits for the
	// machine, ADR 0087); counted in polls, so a frozen test clock cannot stop it.
	patienceMs: number;
};

export enum ReplyKind {
	Exit = "EXIT",
	Running = "RUNNING",
	Started = "STARTED",
	Busy = "BUSY",
	Gone = "GONE",
	Killed = "KILLED",
}

export type Reply =
	| { kind: ReplyKind.Exit; code: number; output: string }
	| { kind: ReplyKind.Running; seconds: number }
	| { kind: ReplyKind.Started | ReplyKind.Gone }
	| { kind: ReplyKind.Busy; holder: string }
	| { kind: ReplyKind.Killed; output: string };

export type DetachedCheck = {
	cwd: string;
	command: string;
	// Task, check, command hash and stage visit; HEAD is added on the machine.
	name: string;
	timeoutMs: number;
	maxBytes: number;
};
