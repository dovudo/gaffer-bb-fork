import type { Scripts } from "./types.js";

const never = <Value>() => new Promise<Value>(() => undefined);

// A service stop kills the child and the run never settles: after a same-process reload the
// core resumes the step under the same key, and a stale run must not write to it (ADR 0035).
export const fencedScripts = (
	scripts: Scripts,
	stopSignal: () => AbortSignal,
): Scripts => ({
	...scripts,
	run: (request, signal) => {
		const stopped = stopSignal();

		if (stopped.aborted) {
			return never();
		}

		return scripts.run(request, AbortSignal.any([signal, stopped])).then(
			(result) => (stopped.aborted ? never() : result),
			(error: unknown) => (stopped.aborted ? never() : Promise.reject(error)),
		);
	},
});
