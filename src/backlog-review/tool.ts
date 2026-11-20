import { BacklogReviewState } from "../store/index.js";
import type { ReviewStore } from "./deps.js";
import { MAX_REFUSALS, REVIEW_TOOL } from "./types.js";
import { judgeReport } from "./validate.js";

export type Handed = { ok: boolean; text: string };

// The review agent's tool call (ADR 0079). Only the thread of a running review may hand a report over; one that
// breaks the rules is refused with every problem listed, twice; the third refusal gives the review up.
export const submitReport = (
	store: Pick<
		ReviewStore,
		| "backlogReviewByThread"
		| "getTaskById"
		| "listTasks"
		| "refuseBacklogReview"
		| "failBacklogReview"
		| "finishBacklogReview"
	>,
	threadId: string,
	input: unknown,
	now: number,
): Handed => {
	const row = store.backlogReviewByThread(threadId);

	if (row?.state !== BacklogReviewState.Running) {
		return {
			ok: false,
			text: "This thread is not reviewing any backlog; nothing was recorded. Stop.",
		};
	}

	const sent = new Map(
		row.tasks.flatMap((taskId) => {
			const task = store.getTaskById(taskId);

			return task ? [[task.key, task.id] as const] : [];
		}),
	);
	const keys = new Set(
		store.listTasks({ projectId: row.projectId }).map((task) => task.key),
	);
	const judged = judgeReport(input, sent, keys);

	if (judged.ok) {
		store.finishBacklogReview(row.id, judged.keep, judged.flags, now);

		return {
			ok: true,
			text: "Report recorded. The owner sees it in the Inbox. Stop now; write nothing more.",
		};
	}

	const problems = `- ${judged.errors.join("\n- ")}`;

	if (store.refuseBacklogReview(row.id) > MAX_REFUSALS) {
		store.failBacklogReview(
			row.id,
			`the report was refused ${MAX_REFUSALS + 1} times:\n${problems}`,
			now,
		);

		return {
			ok: false,
			text: `The report was refused again and is given up; nothing was recorded. Stop now.\n${problems}`,
		};
	}

	return {
		ok: false,
		text: `The report was not accepted. Fix these and call ${REVIEW_TOOL} again:\n${problems}`,
	};
};
