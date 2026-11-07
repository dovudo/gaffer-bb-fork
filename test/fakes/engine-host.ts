import type { Flow } from "gaffer";
import * as gaffer from "gaffer";
import { openStore } from "../../src/store/test-db.js";
import { fakeThreads } from "../../src/threads/index.js";

// The real core module, except that `flow` only hands back the definition.
const recordingFlow = <Data = unknown>(definition: Flow<Data>) => definition;

// What enginePlugin needs to load and build, without Postgres or bb.
export const engineHost = () => {
	const host = {
		publish: () => {},
		warn: () => {},
		sourcePath: async () => null,
		stopSignal: () => new AbortController().signal,
		threads: fakeThreads().threads,
	};

	return {
		host,
		store: openStore(),
		loadCore: async () => ({ ...gaffer, flow: recordingFlow }),
	};
};
