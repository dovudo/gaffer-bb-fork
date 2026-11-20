// The role of a backlog review thread (`gafferRole` metadata and its preset name) and its one tool (ADR 0079).
export const REVIEW_ROLE = "backlog-review";
export const REVIEW_TOOL = "gaffer_backlog_review";

const DAY_MS = 24 * 60 * 60_000;

// The automatic review runs on the first pass this long after the last one.
export const WEEK_MS = 7 * DAY_MS;
// Only a backlog task older than this is reviewed.
export const AGE_MS = 7 * DAY_MS;
// A task the owner kept is not flagged again for this long.
export const KEEP_MS = 30 * DAY_MS;
// A review thread gets this long to hand over its report; it is read this often.
export const REVIEW_TIMEOUT_MS = 20 * 60_000;
export const POLL_MS = 10_000;
// A thread that just started or was just nudged may read idle for a moment.
export const GRACE_MS = 60_000;
// At most this many tasks of a project go to one review, the oldest first.
export const MAX_TASKS = 30;
// A refused report is answered with its problems this many times; the next refusal gives the review up.
export const MAX_REFUSALS = 2;
// The kv key of the last start of a review, automatic or on demand (epoch ms).
export const LAST_REVIEW = "backlog-review-last";

export enum Verdict {
	Keep = "keep",
	Stale = "stale",
	Duplicate = "duplicate",
	DoneElsewhere = "done-elsewhere",
	Unclear = "unclear",
}

export enum ReviewMode {
	Weekly = "weekly",
	Off = "off",
}

// A backlog task as the review agent is told about it.
export type BacklogItem = {
	taskId: string;
	key: string;
	title: string;
	// The first lines of its description.
	description: string;
	ageDays: number;
	labels: string[];
	// The Linear issue it carries and that issue's state, if any.
	linear: { identifier: string; stateName: string } | null;
};

// Where a project's review runs: its bb project, its repository and machine.
export type ReviewPlace = {
	bbProjectId: string;
	directory: string;
	machineId: string | null;
	hidden: boolean;
};

export type Gathered = {
	project: { id: string; prefix: string; name: string };
	place: ReviewPlace;
	items: BacklogItem[];
};
