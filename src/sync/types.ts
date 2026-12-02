// Sync boards (ADR 0073): work found in outside sources is offered in the Inbox as suggestions.

export enum SyncSource {
	Linear = "linear",
}

// Linear's workflow state types; an issue of the last two is closed.
export enum LinearStateType {
	Triage = "triage",
	Backlog = "backlog",
	Unstarted = "unstarted",
	Started = "started",
	Completed = "completed",
	Canceled = "canceled",
}

// An issue as Gaffer keeps it (src/sync/linear/ reads it from Linear's GraphQL).
export type LinearIssue = {
	// Linear's own id (uuid), to read the issue again.
	id: string;
	// TRA-123
	identifier: string;
	title: string;
	// Trimmed (DESCRIPTION_LIMIT).
	description: string;
	url: string;
	// Linear's: 0 none, 1 urgent, 2 high, 3 medium, 4 low.
	priority: number;
	stateName: string;
	stateType: string;
	teamKey: string;
	projectName: string | null;
	labels: string[];
	createdAt: number;
	updatedAt: number;
};

export enum FailureKind {
	NoKey = "no_key",
	Refused = "refused",
	Network = "network",
	Timeout = "timeout",
	RateLimited = "rate_limited",
	Broken = "broken",
}

// Why a call to the source failed, in plain Russian; never holds the key.
export type Failure = { kind: FailureKind; message: string };

export type Outcome<Value = unknown> =
	| { ok: true; value: Value }
	| { ok: false; failure: Failure };

export const DESCRIPTION_LIMIT = 4000;
// What the Inbox shows of a description; the accepted task gets it whole (DESCRIPTION_LIMIT).
export const PREVIEW_LIMIT = 1000;
export const LINEAR_LABEL = "linear";
// The background pass reads Linear at most this often.
export const SYNC_EVERY_MS = 30 * 60_000;
export const CLOSED_NOTE = "закрыта в Linear";

export const isClosedState = (stateType: string) =>
	stateType === LinearStateType.Completed ||
	stateType === LinearStateType.Canceled;
