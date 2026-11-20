import type { SyncRecord } from "./record.js";
import { FailureKind } from "./types.js";

// The Linear half of one-click triage (ADR 0073), saved with the triage run.
export enum SyncPhase {
	Running = "running",
	Done = "done",
	// No key: the triage goes on without Linear.
	Skipped = "skipped",
	Failed = "failed",
}

export type SyncPart = {
	phase: SyncPhase;
	// Why it was skipped or failed, plain Russian.
	note: string | null;
	// New suggestions from this sync, and all waiting in the Inbox after it.
	created: number;
	pending: number;
};

export const newSyncPart = (): SyncPart => ({
	phase: SyncPhase.Running,
	note: null,
	created: 0,
	pending: 0,
});

// The part as a finished sync leaves it.
export const partOf = (record: SyncRecord): SyncPart => {
	if (record.counts) {
		return {
			phase: SyncPhase.Done,
			note: null,
			created: record.counts.created,
			pending: record.counts.pending,
		};
	}

	return {
		phase:
			record.failure?.kind === FailureKind.NoKey
				? SyncPhase.Skipped
				: SyncPhase.Failed,
		note: record.failure?.message ?? null,
		created: 0,
		pending: 0,
	};
};
