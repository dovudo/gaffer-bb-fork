import { captureTail } from "./tail.js";
import type { Child, Settle } from "./types-child.js";

// Captures both tails, records `exit` and resolves on `close`; `error` calls notStarted.
// The returned function marks the run as timed out.
export const listenChild = (
	child: Child,
	maxBytes: number,
	resolve: Settle["resolve"],
	notStarted: (error: unknown) => void,
): (() => void) => {
	const stdout = captureTail(child.stdout, maxBytes);
	const stderr = captureTail(child.stderr, maxBytes);
	let code: number | null = null;
	let signal: string | null = null;
	let timedOut = false;

	child.on("error", notStarted);
	child.on("exit", (exitCode, exitSignal) => {
		code = typeof exitCode === "number" ? exitCode : null;
		signal = typeof exitSignal === "string" ? exitSignal : null;
	});
	child.on("close", () =>
		resolve({
			started: true,
			code,
			signal,
			timedOut,
			stdout: stdout(),
			stderr: stderr(),
		}),
	);

	return () => {
		timedOut = true;
	};
};
