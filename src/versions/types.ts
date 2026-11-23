import type { Task } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { FlowSpec } from "../spec/index.js";
import type { Store } from "../store/index.js";

// Effects the engine registers for itself; a spec may not name them and a person may not call them.
export enum InternalEffect {
	Enter = "enter",
	Displace = "displace",
	Repin = "repin",
	// Stops a task that spent more tokens than its budget (ADR 0044); resumes it after a new limit.
	OverBudget = "overBudget",
	BudgetResume = "budgetResume",
	// Parks a task that waits for a dependency that can no longer finish; its reason is set just before the call.
	Block = "block",
	// Sends a task parked in needs_human on a lost link back to the stage it lost it in (ADR 0087).
	MachineResume = "machineResume",
}

// The serializer key every registry change takes before any project key.
export const REGISTRY_KEY = "flow-registry";

export type VersionStore = Pick<
	Store,
	"getFlowVersion" | "allFlowVersions" | "latestFlowVersion"
>;

// A flow_versions id, or null for KANBAN_SPEC.
export type Pin = number | null;

// `version` is the per-project number, null for KANBAN_SPEC; `reason` names an unreadable stored
// version or a malformed pin in the core data.
export type Pinned =
	| { ok: true; pin: Pin; version: number | null; spec: FlowSpec }
	| { ok: false; reason: string };

// A pin whose spec is readable.
export type PinnedSpec = Extract<Pinned, { ok: true }>;

// A readable stored version: the only kind a migration targets (flow_migrations.flow_version_id is NOT NULL).
export type StoredSpec = PinnedSpec & { pin: number; version: number };

// The core data's flowVersionId checked at runtime: missing or null is null, a positive integer is
// itself; anything else is malformed and never read as the built-in version.
export type PinRead = { ok: true; pin: Pin } | { ok: false; reason: string };

// One resolver per Engine; stored versions are immutable, so parsed specs are cached by id.
export type PinnedSpecs = {
	ofVersion: (pin: Pin) => Pinned;
	// pinOf, then ofVersion; a malformed pin gives its PinRead reason. Every reader of a core task's
	// pin (dispatch, gate, reads, migration, lifecycle, deletion) resolves it through here.
	ofTask: (task: Pick<Task<BoardData>, "id" | "data">) => Pinned;
	// KANBAN_SPEC first, then every stored version by id. Reads allFlowVersions on every call, so a
	// version added since the last call appears; only the parsing is cached.
	all: () => Pinned[];
};

// Runs work after every earlier work of the same key; not re-entrant for one key.
export type Serialize = <Value = unknown>(
	key: string,
	work: () => Promise<Value>,
) => Promise<Value>;
