import type { Engine } from "../engine/index.js";
import type { Store } from "../store/index.js";
import type { HermesClient } from "./client.js";

// What the Hermes mirror needs from the plugin (ADR 0071); the engine is null while the core starts.
export type HermesDeps = {
	store: Store;
	engine: () => Engine | null;
	client: HermesClient;
	// The ordinary Gaffer create, in the backlog of the Hermes project, with the given labels.
	createTask: (input: {
		tracker: string;
		title: string;
		description: string;
		labels: string[];
	}) => Promise<{ id: string; key: string }>;
	now: () => number;
	sleep: (ms: number) => Promise<void>;
	warn: (message: string) => void;
	// Tells the board a mirrored task changed.
	changed: () => void;
};
