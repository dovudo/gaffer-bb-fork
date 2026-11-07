import type { Engine } from "../engine/index.js";
import type { Settings } from "../settings/index.js";
import type { Preset, Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

// What the setup handlers use; BoardPorts satisfies it structurally (ADR 0026).
export type SetupPorts = {
	store: Store;
	engine: () => Engine | null;
	threads: Threads;
	// Publishes gaffer-changed after a write the engine did not announce.
	changed: () => void;
	// Tells the watcher a write was already announced.
	settled: () => void;
	// The linked bb project's default source path, or null (ADR 0027).
	sourcePath: (
		bbProjectId: string,
		signal: AbortSignal,
	) => Promise<string | null>;
};

// Keys of one spec record (stages, effects) or of columns by stage.
export type KeyedChanges = {
	added: string[];
	removed: string[];
	changed: string[];
};

// A structural diff of two flow specs; `reordered` is a column order change of kept stages.
export type SpecDiff = {
	name: { from: string; to: string } | null;
	stages: KeyedChanges;
	effects: KeyedChanges;
	columns: KeyedChanges;
	reordered: boolean;
};

// What describeFlow needs before any network call, or why it is blocked (ADR 0027).
export type DraftTarget =
	| { prefix: string; settings: Settings; preset: Preset; bbProjectId: string }
	| { reason: string };

// The last fenced json block of an agent reply, or why there is none.
export type ReplyJson = { json: unknown } | { reason: string };
