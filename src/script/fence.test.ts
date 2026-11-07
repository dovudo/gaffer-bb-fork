import { describe, expect, it, vi } from "vitest";
import { fencedScripts } from "./fence.js";
import type { ScriptRequest, ScriptResult, Scripts } from "./types.js";

const request: ScriptRequest = {
	program: { command: "true" },
	cwd: "/repo",
	env: {},
	timeoutMs: 1000,
	maxBytes: 100,
};

const passed: ScriptResult = {
	started: true,
	code: 0,
	signal: null,
	timedOut: false,
	stdout: { text: "", truncated: false },
	stderr: { text: "", truncated: false },
};

// A run that settles when its signal aborts, like runWith after it kills the group.
const abortable = (): Scripts => ({
	exists: async () => true,
	run: vi.fn(
		(_request: ScriptRequest, signal: AbortSignal) =>
			new Promise<ScriptResult>((_resolve, reject) => {
				signal.addEventListener("abort", () => reject(signal.reason), {
					once: true,
				});
			}),
	),
});

const PENDING = "pending";

const settledOrPending = async (run: Promise<ScriptResult>) => {
	// setImmediate runs after every queued promise callback has run.
	const later = new Promise<string>((resolve) =>
		setImmediate(resolve, PENDING),
	);

	return Promise.race([
		run.then(
			() => "resolved",
			() => "rejected",
		),
		later,
	]);
};

describe("fencedScripts", () => {
	it("passes a result through while the service runs", async () => {
		const scripts: Scripts = {
			exists: async () => true,
			run: async () => passed,
		};
		const stop = new AbortController();

		expect(
			await fencedScripts(scripts, () => stop.signal).run(
				request,
				new AbortController().signal,
			),
		).toEqual(passed);
	});

	it("still rejects on the step's own abort", async () => {
		const stop = new AbortController();
		const step = new AbortController();
		const run = fencedScripts(abortable(), () => stop.signal).run(
			request,
			step.signal,
		);

		step.abort(new Error("canceled"));

		await expect(run).rejects.toThrow("canceled");
	});

	it("aborts the child on a service stop and never settles", async () => {
		const scripts = abortable();
		const stop = new AbortController();
		const run = fencedScripts(scripts, () => stop.signal).run(
			request,
			new AbortController().signal,
		);
		const [, signal] = vi.mocked(scripts.run).mock.calls[0] ?? [];

		stop.abort();

		expect(signal?.aborted).toBe(true);
		expect(await settledOrPending(run)).toBe(PENDING);
	});

	it("does not start a run once the service stopped", async () => {
		const scripts = abortable();
		const run = fencedScripts(scripts, () => AbortSignal.abort()).run(
			request,
			new AbortController().signal,
		);

		expect(scripts.run).not.toHaveBeenCalled();
		expect(await settledOrPending(run)).toBe(PENDING);
	});

	it("reads the stop signal of the current service start", async () => {
		const first = new AbortController();
		let current = first.signal;
		const scripts: Scripts = {
			exists: async () => true,
			run: async () => passed,
		};
		const fenced = fencedScripts(scripts, () => current);

		first.abort();
		current = new AbortController().signal;

		expect(await fenced.run(request, new AbortController().signal)).toEqual(
			passed,
		);
	});
});
