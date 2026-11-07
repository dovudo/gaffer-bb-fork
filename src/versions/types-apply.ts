export enum ApplyMode {
	Drain = "drain",
	Migrate = "migrate",
}

// Task keys (`ABC-12`) by what a migration did with them (ADR 0021); all empty for ApplyMode.Drain.
export type TaskOutcome = {
	migrated: string[];
	displaced: string[];
	draining: string[];
	unfinished: string[];
};

// `version` is the per-project number (flow_versions.version), not the flow_versions id.
export type ApplyResult =
	| ({ ok: true; version: number; warnings: string[] } & TaskOutcome)
	| { ok: false; issues: string[] };

// `version` is the target's per-project number (flow_versions.version), not its id; null while the project
// has no versions.
export type MigrateResult =
	| ({ ok: true; version: number | null } & TaskOutcome)
	| { ok: false; issues: string[] };

// What reconciling one intent ended with; `unresolved` leaves the intent and blocks the task's calls.
export enum Reconciled {
	Resolved = "resolved",
	Unresolved = "unresolved",
}

// Where one task of a migration ends up in TaskOutcome; `kept` is a closed task or one already at the target.
export enum TaskMigration {
	Migrated = "migrated",
	Displaced = "displaced",
	Draining = "draining",
	Unfinished = "unfinished",
	Kept = "kept",
}
