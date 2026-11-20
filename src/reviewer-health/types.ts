// Browser-safe: no runtime imports. Which reviewers (AI review, evaluator) are known to be down (ADR 0076).

// A reviewer on a machine: the machine is a bb host id, null for the plugin's own machine.
export type ReviewerKey = {
	provider: string;
	model: string;
	machine: string | null;
};

// Where a probe of the reviewer can run: the bb project and directory of the review that failed.
export type ProbePlace = { bbProjectId: string; path: string };

// One failure that is not about the task: the provider refused (authorisation, not available) or the thread
// could not start or ended as an error.
export type ReviewerFailure = ReviewerKey & {
	error: string;
	place: ProbePlace | null;
};

// A reviewer recorded as down: the first line of its last error, first and last time seen (ms), how many times,
// and which pushes went out (one when it went down, one after a day).
export type ReviewerDown = ReviewerKey & {
	error: string;
	firstAt: number;
	lastAt: number;
	count: number;
	place: ProbePlace | null;
	pushed: { down: boolean; day: boolean };
};

// What the AI review and the evaluator use: whether to skip a reviewer now, and what happened to it.
export type ReviewerHealthPort = {
	// The record while the reviewer is held back (down and seen within HOLD_MS), else null.
	held: (key: ReviewerKey) => Promise<ReviewerDown | null>;
	failed: (failure: ReviewerFailure) => Promise<void>;
	ok: (key: ReviewerKey) => Promise<void>;
};

// The board's notice: every reviewer recorded as down, with its machine's name.
export type ReviewerNoticeView = {
	down: (ReviewerDown & { machineName: string | null })[];
};
