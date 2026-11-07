import { type ChildProcess, fork } from "node:child_process";
import path from "node:path";

const WORKER = path.resolve("test/support/restart-worker.ts");
const EXEC_ARGV = [
	"--experimental-transform-types",
	"--disable-warning=ExperimentalWarning",
	"--import",
	path.resolve("test/support/ts-register.mjs"),
];

// The next IPC message of the worker; rejects when it exits first.
export const nextMessage = (child: ChildProcess) =>
	new Promise<unknown>((resolve, reject) => {
		const onExit = (code: number | null, signal: string | null) =>
			reject(new Error(`worker exited (${code ?? signal}) before replying`));

		child.once("exit", onExit);
		child.once("message", (message) => {
			child.off("exit", onExit);
			resolve(message);
		});
	});

export const ask = (child: ChildProcess, message: object) => {
	const reply = nextMessage(child);

	child.send(message);

	return reply;
};

// The worker's exit signal or code, once it has exited.
export const exited = (child: ChildProcess) =>
	new Promise<string | number | null>((resolve) => {
		if (child.exitCode !== null || child.signalCode !== null) {
			resolve(child.signalCode ?? child.exitCode);
			return;
		}

		child.once("exit", (code, signal) => resolve(signal ?? code));
	});

// Forks a restart worker and waits for its `ready` message.
export const forkWorker = async (env: Record<string, string>) => {
	const child = fork(WORKER, [], {
		execArgv: EXEC_ARGV,
		env: { ...process.env, ...env },
		stdio: ["ignore", "ignore", "inherit", "ipc"],
	});

	await nextMessage(child);

	return child;
};

export const killWorker = async (child: ChildProcess) => {
	child.kill("SIGKILL");

	return exited(child);
};
