import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeChild, fakeHost } from "../../test/fakes/child.js";
import { runWith } from "./run.js";
import type { ScriptRequest } from "./types.js";

const request = (command?: string): ScriptRequest => ({
	program: command ? { command } : { scriptPath: "/s.mjs" },
	cwd: "/wt",
	env: {},
	timeoutMs: 1000,
	maxBytes: 64,
});

const signal = () => new AbortController().signal;

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("runWith start failures", () => {
	it("a sync throw gives started false, with PATH only for bash", async () => {
		const spawnError = new Error("spawn ENOENT");
		const node = fakeHost(fakeChild(), { spawnError });
		const bash = fakeHost(fakeChild(), { spawnError, env: { PATH: "/bin" } });

		expect(await runWith(node.host, request(), signal())).toEqual({
			started: false,
			error: "could not start /fake/node: spawn ENOENT",
		});
		expect(await runWith(bash.host, request("ls"), signal())).toEqual({
			started: false,
			error: "could not start bash: spawn ENOENT (PATH=/bin)",
		});
		expect(vi.getTimerCount()).toBe(0);
	});

	it("an error event gives started false and a later close is ignored", async () => {
		const fake = fakeChild(null);
		const { host } = fakeHost(fake);
		const result = runWith(host, request(), signal());

		fake.fail(new Error("EACCES\u0007"));
		fake.close();

		expect(await result).toEqual({
			started: false,
			error: "could not start /fake/node: EACCES",
		});
		expect(vi.getTimerCount()).toBe(0);
	});

	it("without a pid a timeout and an abort kill nothing but destroy the streams", async () => {
		const timedOut = fakeChild(null);
		const timedHost = fakeHost(timedOut);
		const first = runWith(timedHost.host, request(), signal());

		vi.advanceTimersByTime(1000);
		timedOut.close();

		expect(await first).toMatchObject({ timedOut: true });
		expect(timedHost.killed).toEqual([]);
		expect(timedOut.stdout.destroyed).toBe(true);

		const aborted = fakeChild(null);
		const abortedHost = fakeHost(aborted);
		const controller = new AbortController();
		const second = runWith(abortedHost.host, request(), controller.signal);

		controller.abort(new Error("stop"));

		await expect(second).rejects.toThrow("stop");
		expect(abortedHost.killed).toEqual([]);
		expect(aborted.stderr.destroyed).toBe(true);
	});
});
