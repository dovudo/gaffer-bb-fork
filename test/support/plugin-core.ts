import path from "node:path";
import { loadModules, type PostgresPlace } from "../../src/core/index.js";
import { type Engine, enginePlugin } from "../../src/engine/index.js";
import type { Store } from "../../src/store/index.js";
import { fakeThreads } from "../../src/threads/index.js";
import { startIsolatedCore } from "./core-run.js";
import type { IsolatedCore } from "./types.js";

// The production plugin load (registration and defineFlow) and build on a real core with its own Postgres.
export const startPluginCore = async (
	store: Store,
	place?: PostgresPlace,
): Promise<{ run: IsolatedCore; engine: Engine; warnings: string[] }> => {
	const warnings: string[] = [];
	const modules = await loadModules(path.resolve("."));
	const plugin = enginePlugin(
		{
			publish: () => {},
			warn: (message) => warnings.push(message),
			sourcePath: async () => null,
			threads: fakeThreads().threads,
			stopSignal: () => new AbortController().signal,
		},
		store,
		async () => modules.core,
	);
	const run = await startIsolatedCore(plugin.load, place);

	return { run, engine: await plugin.build(), warnings };
};
