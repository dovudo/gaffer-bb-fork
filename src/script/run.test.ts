import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeChild, fakeHost } from "../../test/fakes/child.js";
import { runWith } from "./run.js";
import type { ScriptRequest } from "./types.js";

const request = (patch: Partial<ScriptRequest> = {}): ScriptRequest => ({
	program: { scriptPath: "/repo/.gaffer/effects/lint.mjs" },
	cwd: "/wt",
	env: { GAFFER_TASK_ID: "t1" },
	timeoutMs: 1000,
	maxBytes: 4,
	...patch,
});

const signal = () => new AbortController().signal;

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
});

describe("runWith", () => {
	it("runs a script with node, detached, with the allowlisted env", async () => {
		const fake = fakeChild();
		const { host, spawned } = fakeHost(fake);
		const result = runWith(host, request(), signal());

		fake.stdout.write("hello");
		fake.exit(0, null);
		fake.close();

		expect(await result).toEqual({
			started: true,
			code: 0,
			signal: null,
			timedOut: false,
			stdout: { text: "ello", truncated: true },
			stderr: { text: "", truncated: false },
		});
		expect(spawned).toEqual([
			{
				file: "/fake/node",
				args: ["/repo/.gaffer/effects/lint.mjs"],
				cwd: "/wt",
				env: { PATH: "/bin", HOME: "/home/me", GAFFER_TASK_ID: "t1" },
				detached: true,
			},
		]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("runs a command with bash -c and reports its exit code", async () => {
		const fake = fakeChild();
		const { host, spawned } = fakeHost(fake);
		const result = runWith(
			host,
			request({ program: { command: "exit 3" } }),
			signal(),
		);

		fake.exit(3, null);
		fake.close();

		expect(await result).toMatchObject({ started: true, code: 3 });
		expect(spawned[0]).toMatchObject({ file: "bash", args: ["-c", "exit 3"] });
	});

	it("kills the group on a timeout and settles on close", async () => {
		const fake = fakeChild();
		const { host, killed } = fakeHost(fake);
		const result = runWith(host, request(), signal());

		vi.advanceTimersByTime(1000);
		expect(killed).toEqual([4242]);
		expect(fake.stdout.destroyed && fake.stderr.destroyed).toBe(true);

		fake.exit(null, "SIGKILL");
		fake.close();

		expect(await result).toMatchObject({ timedOut: true, signal: "SIGKILL" });
	});

	it("rejects with the reason on abort and ignores the later close", async () => {
		const fake = fakeChild();
		const { host, killed } = fakeHost(fake);
		const controller = new AbortController();
		const result = runWith(host, request(), controller.signal);

		controller.abort(new Error("canceled"));
		fake.close();

		await expect(result).rejects.toThrow("canceled");
		expect(killed).toEqual([4242]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("does not spawn with a pre-aborted signal", async () => {
		const { host, spawned } = fakeHost(fakeChild());
		const controller = new AbortController();

		controller.abort(new Error("gone"));

		await expect(runWith(host, request(), controller.signal)).rejects.toThrow(
			"gone",
		);
		expect(spawned).toEqual([]);
	});
});
