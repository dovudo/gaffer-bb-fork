import type {
	ScriptRequest,
	ScriptResult,
	Scripts,
} from "../../src/script/index.js";

export type FakeScripts = { scripts: Scripts; requests: ScriptRequest[] };

export const exitWith = (
	code: number,
	stderr = "",
	stdout = "",
): Extract<ScriptResult, { started: true }> => ({
	started: true,
	code,
	signal: null,
	timedOut: false,
	stdout: { text: stdout, truncated: false },
	stderr: { text: stderr, truncated: false },
});

// run records each request and returns the next of `results` (exit 0 once they run out);
// exists is false only for `missing`. run rejects at once on an aborted signal.
export const fakeScripts = (
	results: ScriptResult[] = [],
	missing: string[] = [],
): FakeScripts => {
	const requests: ScriptRequest[] = [];
	const queue = [...results];
	const scripts: Scripts = {
		run: async (request, signal) => {
			signal.throwIfAborted();
			requests.push(request);

			return queue.shift() ?? exitWith(0);
		},
		exists: async (path) => !missing.includes(path),
	};

	return { scripts, requests };
};
