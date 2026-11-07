import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import type { Child, ScriptHost } from "../../src/script/index.js";

// A spawned fake: write to the streams, then emit `exit` and `close` as a real child would.
export type FakeChild = {
	child: Child;
	stdout: PassThrough;
	stderr: PassThrough;
	exit: (code: number | null, signal: string | null) => void;
	fail: (error: Error) => void;
	close: () => void;
};

export type FakeHost = {
	host: ScriptHost;
	spawned: Array<{
		file: string;
		args: string[];
		cwd: string;
		env: Record<string, string>;
		detached: boolean;
	}>;
	killed: number[];
};

// pid 4242 by default; `null` leaves child.pid undefined, a spawn that never got a process.
export const fakeChild = (pid: number | null = 4242): FakeChild => {
	const events = new EventEmitter();
	const stdout = new PassThrough();
	const stderr = new PassThrough();
	const child: Child = {
		...(pid === null ? {} : { pid }),
		stdout,
		stderr,
		on: (event, listener) => events.on(event, listener),
	};

	return {
		child,
		stdout,
		stderr,
		exit: (code, signal) => events.emit("exit", code, signal),
		fail: (error) => events.emit("error", error),
		close: () => events.emit("close"),
	};
};

// node is '/fake/node'; spawn records the call and returns the child, or throws `spawnError`.
export const fakeHost = (
	fake: FakeChild,
	options: {
		env?: Record<string, string | undefined>;
		spawnError?: Error;
	} = {},
): FakeHost => {
	const spawned: FakeHost["spawned"] = [];
	const killed: number[] = [];
	const host: ScriptHost = {
		spawn: (file, args, { cwd, env, detached }) => {
			spawned.push({ file, args, cwd, env, detached });

			if (options.spawnError) {
				throw options.spawnError;
			}

			return fake.child;
		},
		kill: (pid) => killed.push(pid),
		env: options.env ?? { PATH: "/bin", HOME: "/home/me", SECRET: "x" },
		node: "/fake/node",
	};

	return { host, spawned, killed };
};
