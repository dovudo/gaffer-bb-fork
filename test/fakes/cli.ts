import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { cliSpec } from "../../src/cli/index.js";
import type { MachinePort } from "../../src/cli/types.js";
import { fakeThreads } from "../../src/threads/index.js";
import { createTestEngine } from "./engine.js";

// The CLI over the fake core, an in-memory store and fake threads.
export const createTestCli = (
	files: Record<string, string> = {},
	machine?: MachinePort,
) => {
	const base = createTestEngine();
	const fake = fakeThreads();
	const changes: number[] = [];
	const registration = cliSpec({
		store: base.store,
		engine: () => base.engine,
		threads: fake.threads,
		readFile: async (path) =>
			files[path] ?? Promise.reject(new Error("ENOENT")),
		changed: () => changes.push(changes.length),
		engineStatus: () => ({ ready: true, message: null }),
		...(machine ? { machine } : {}),
	});
	const run = (argv: string[], ctx: PluginCliContext = {}) =>
		registration.run(argv, ctx);
	const json = async (argv: string[], ctx: PluginCliContext = {}) => {
		const result = await run([...argv, "--json"], ctx);

		return {
			exitCode: result.exitCode,
			body: JSON.parse(result.stdout ?? "null"),
		};
	};

	return { ...base, ...fake, run, json, changes };
};
