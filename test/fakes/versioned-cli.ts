import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { afterEach } from "vitest";
import { cliSpec } from "../../src/cli/index.js";
import { fakeThreads } from "../../src/threads/index.js";
import type { VersionedCli } from "./types.js";
import { createVersionedEngine } from "./versioned-engine.js";

// The CLI over createVersionedEngine(), for flow writes: it replaces versioned.engine.publish in place
// (no engine copy, so cliSpec's engine(), liveCore and pinResolver share one Engine) with a recorder
// pushing {channel, payload} to `published`;
// `changes` the CLI's changed() calls (expected to stay empty), `files` is the mutable readFile map
// (ENOENT otherwise). Spreads the VersionedEngine, so liveCore(cli, coreTaskId) works; call reset()
// in afterEach.
export const createVersionedCli = (
	files: Record<string, string> = {},
): VersionedCli => {
	const versioned = createVersionedEngine();
	const published: VersionedCli["published"] = [];
	versioned.engine.publish = (channel, payload) => {
		published.push({ channel, payload });
	};
	const changes: number[] = [];
	const registration = cliSpec({
		store: versioned.store,
		engine: () => versioned.engine,
		threads: fakeThreads().threads,
		readFile: async (path) =>
			files[path] ?? Promise.reject(new Error("ENOENT")),
		changed: () => changes.push(changes.length),
		engineStatus: () => ({ ready: true, message: null }),
	});
	const run = async (argv: string[], ctx: PluginCliContext = {}) =>
		registration.run(argv, ctx);
	const json = async (argv: string[], ctx: PluginCliContext = {}) => {
		const result = await run([...argv, "--json"], ctx);

		return {
			exitCode: result.exitCode,
			body: JSON.parse(result.stdout ?? "null"),
		};
	};

	return { ...versioned, run, json, changes, published, files };
};

// For a test file: returns a factory of fresh CLIs and resets the last one after each test.
export const versionedClis = () => {
	let current: VersionedCli | undefined;
	afterEach(() => current?.reset());

	return (files?: Record<string, string>) => {
		current = createVersionedCli(files);

		return current;
	};
};
