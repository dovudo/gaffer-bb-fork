import type { Child, ScriptHost, Watch } from "./types-child.js";

// Kills the child's group (only when it has a pid) and destroys both streams.
export const stopChild = (host: ScriptHost, child: Child): void => {
	if (child.pid !== undefined) {
		host.kill(child.pid);
	}

	child.stdout.destroy();
	child.stderr.destroy();
};

// The timer calls onTimeout, then stopChild, and leaves settling to `close`; the abort
// calls stopChild, then rejects with signal.reason. Returns the cleanup of both.
export const watchChild = (
	host: ScriptHost,
	child: Child,
	{ timeoutMs, signal, onTimeout, reject }: Watch,
): (() => void) => {
	const timer = setTimeout(() => {
		onTimeout();
		stopChild(host, child);
	}, timeoutMs);

	const onAbort = () => {
		stopChild(host, child);
		reject(signal.reason);
	};

	signal.addEventListener("abort", onAbort, { once: true });

	return () => {
		clearTimeout(timer);
		signal.removeEventListener("abort", onAbort);
	};
};
