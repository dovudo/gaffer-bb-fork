import { BacklogReviewState, Stage } from "../store/index.js";
import type { ReviewStore } from "./deps.js";
import type { Verdict } from "./types.js";

const DAY_MS = 24 * 60 * 60_000;

// One task the review found not worth keeping, as the Inbox card lists it.
export type BacklogRow = {
	taskId: string;
	key: string;
	title: string;
	verdict: Verdict | string;
	why: string;
	evidence: string;
	duplicateOf: string | null;
	ageDays: number;
	flaggedAt: number;
};

// The Inbox card of the backlog review (ADR 0079): open flags of tasks still in the backlog, oldest task first;
// `failed` the projects whose last review gave up (with why), `running` while a review works.
export type BacklogCard = {
	rows: BacklogRow[];
	running: boolean;
	failed: { prefix: string; error: string }[];
};

export const cardOf = (
	store: Pick<
		ReviewStore,
		| "openBacklogFlags"
		| "getTaskById"
		| "runningBacklogReviews"
		| "listProjects"
		| "lastBacklogReview"
	>,
	now: number,
	since: number | undefined,
): BacklogCard => {
	const rows = store.openBacklogFlags().flatMap((flag): BacklogRow[] => {
		const task = store.getTaskById(flag.taskId);

		return task?.stage === Stage.Backlog
			? [
					{
						taskId: task.id,
						key: task.key,
						title: task.title,
						verdict: flag.verdict,
						why: flag.why,
						evidence: flag.evidence,
						duplicateOf: flag.duplicateOf,
						ageDays: Math.floor((now - Date.parse(task.createdAt)) / DAY_MS),
						flaggedAt: flag.flaggedAt,
					},
				]
			: [];
	});
	const failed = store.listProjects().flatMap((project) => {
		const last = store.lastBacklogReview(project.id);

		return last?.state === BacklogReviewState.Failed &&
			since !== undefined &&
			last.startedAt >= since
			? [{ prefix: project.prefix, error: last.error ?? "" }]
			: [];
	});

	return {
		rows: rows.sort((left, right) => right.ageDays - left.ageDays),
		running: store.runningBacklogReviews().length > 0,
		failed,
	};
};
