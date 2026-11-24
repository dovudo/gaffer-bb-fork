// Who holds or waits for a machine's heavy-step lock (ADR 0088): the task, its key for the owner, and the step.
export type Holder = { taskId: string; key: string; step: string };

// The key of this machine (a project without a machine runs here).
export const LOCAL_MACHINE = "local";

export type MachineLocks = {
	// Runs `work` once this task holds the machine's lock; waits in order of arrival behind the holder. An abort
	// while waiting rejects with the signal's reason and leaves the line.
	run: <Value>(
		machine: string,
		holder: Holder,
		work: () => Promise<Value>,
		signal?: AbortSignal,
	) => Promise<Value>;
	// The lock a task waits for and who holds it; null when the task does not wait.
	waitingOf: (taskId: string) => { machine: string; holder: Holder } | null;
	holderOf: (machine: string) => Holder | null;
};
