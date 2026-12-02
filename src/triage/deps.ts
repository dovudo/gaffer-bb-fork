import type { HermesPart } from "../hermes/index.js";
import type { ImportModels } from "../import/index.js";
import type { Store } from "../store/index.js";
import type { SyncPart } from "../sync/index.js";
import type { TriagePorts } from "./ports.js";

export type Kv = {
	get: <T>(key: string) => Promise<T | undefined>;
	set: (key: string, value: unknown) => Promise<void>;
};

export type TriageDeps = {
	kv: Kv;
	store: Pick<
		Store,
		| "getTriageMark"
		| "putTriageMark"
		| "pendingProposalOf"
		| "addProposal"
		| "attachThread"
		| "addComment"
		| "getTaskById"
	>;
	// A fresh port set per run (its kanban reads are cached for that run).
	ports: () => TriagePorts;
	models: () => Promise<ImportModels>;
	days: () => Promise<number>;
	// The ordinary Gaffer create in the backlog.
	createTask: (input: {
		tracker: string;
		title: string;
		description: string;
	}) => Promise<{ id: string; key: string }>;
	// One digest push; rejects when bb could not deliver it.
	notify: (message: { title: string; body: string }) => Promise<void>;
	warn: (message: string) => void;
	now: () => number;
	newId: () => string;
	// The Hermes half of the run (ADR 0071), run beside the threads; it changes `part` and saves through `save`.
	// Absent leaves Hermes out.
	hermes?: (part: HermesPart, save: () => Promise<void>) => Promise<void>;
	hermesEnabled?: () => Promise<boolean>;
	// The Linear half (ADR 0073): one sync of the Inbox with Linear, the same way. Absent leaves Linear out.
	linear?: (part: SyncPart, save: () => Promise<void>) => Promise<void>;
};
