import type { FlowSpec } from "../spec/index.js";
import type { Project, TaskPin } from "../store/index.js";
import type { TaskOutcome, VersionEntry } from "../versions/index.js";

// `flow` replies under --json (ADR 0030–0032). `version` is always the per-project number, null for the
// built-in kanban, never the flow_versions id.
export type FlowShown = {
	project: Project;
	version: number | null;
	spec: FlowSpec;
};

// `pins` covers every task of the project, done and canceled included.
export type FlowHistory = {
	project: Project;
	versions: VersionEntry[];
	pins: TaskPin[];
};

export type FlowValidated = {
	project: Project;
	valid: true;
	warnings: string[];
};

export type FlowApplied = {
	project: Project;
	version: number;
	warnings: string[];
} & TaskOutcome;

// Rollback's stored reply: the applied version plus the target it restores.
export type FlowRestored = FlowApplied & {
	target: number | null;
	stored: true;
};

// applyReply's per-command parts: apply's body passes FlowApplied through, rollback's adds target, stored.
// staleHint follows a STALE_FLOW refusal, refusalHint any other refusal.
export type ApplyReply = {
	headline: (applied: FlowApplied) => string;
	staleHint: string;
	refusalHint: string;
	body: (applied: FlowApplied) => FlowApplied | FlowRestored;
};

export type FlowMigrated = {
	project: Project;
	version: number | null;
} & TaskOutcome;

// `stored` false: the target already is the active spec and nothing was written; `version` is then the
// active per-project version, equal in content to `target`.
export type FlowRolledBack =
	| FlowRestored
	| {
			project: Project;
			target: number | null;
			version: number | null;
			stored: false;
	  };
