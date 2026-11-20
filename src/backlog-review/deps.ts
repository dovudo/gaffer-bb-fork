import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import type { Gathered, ReviewMode } from "./types.js";

export type Kv = {
	get: (key: string) => Promise<unknown>;
	set: (key: string, value: unknown) => Promise<void>;
};

export type ReviewStore = Pick<
	Store,
	| "listProjects"
	| "listTasks"
	| "getTaskById"
	| "addBacklogReview"
	| "runningBacklogReviews"
	| "backlogReviewByThread"
	| "lastBacklogReview"
	| "setBacklogReviewThread"
	| "nudgeBacklogReview"
	| "refuseBacklogReview"
	| "failBacklogReview"
	| "finishBacklogReview"
	| "openBacklogFlags"
	| "keepBacklogTask"
	| "closeBacklogFlag"
	| "keptBacklogTasks"
>;

export type ReviewDeps = {
	store: ReviewStore;
	threads: Threads;
	kv: Kv;
	// The projects a review may look at (not archived, not the Hermes one).
	reviewable: (projectId: string) => boolean;
	// The project's tasks as the agent is told about them, and where it runs; an error when it cannot run.
	gather: (
		projectId: string,
		taskIds: string[],
	) => Promise<Gathered | { error: string }>;
	// The plugin setting, read at each pass.
	mode: () => Promise<ReviewMode>;
	// Cancels a backlog task through its flow's own action and says why on it; throws when refused.
	cancel: (taskId: string, comment: string) => Promise<void>;
	now: () => number;
	warn: (message: string) => void;
	// Publishes gaffer-changed.
	changed: () => void;
};
