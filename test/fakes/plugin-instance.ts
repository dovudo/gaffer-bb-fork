import * as gaffer from "gaffer";
import { enginePlugin } from "../../src/engine/index.js";
import type { Store } from "../../src/store/index.js";
import { fakeThreads } from "../../src/threads/index.js";

// One plugin load over `store`, with its own threads so a test can tell which load's ports ran;
// the core's `flow` only hands back the definition.
export const pluginInstance = (store: Store) => {
	const threads = fakeThreads();
	const plugin = enginePlugin(
		{
			publish: () => {},
			warn: () => {},
			sourcePath: async () => null,
			stopSignal: () => new AbortController().signal,
			threads: threads.threads,
		},
		store,
		async () => ({ ...gaffer, flow: (definition) => definition }),
	);

	return { plugin, threads };
};
