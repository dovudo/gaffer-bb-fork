import { z } from "zod";
import { identifier } from "./inputs.js";

const taskIds = z
	.object({ taskIds: z.array(identifier).min(1).max(200) })
	.strict();

export const backlogCardView = z.object({
	rows: z.array(
		z.object({
			taskId: z.string(),
			key: z.string(),
			title: z.string(),
			verdict: z.string(),
			why: z.string(),
			evidence: z.string(),
			duplicateOf: z.string().nullable(),
			ageDays: z.number(),
			flaggedAt: z.number(),
		}),
	),
	running: z.boolean(),
	failed: z.array(z.object({ prefix: z.string(), error: z.string() })),
});

export type BacklogCardView = z.infer<typeof backlogCardView>;

// The backlog review (ADR 0079): the Inbox card, «Проверить бэклог», and the owner's «Закрыть» / «Оставить».
export const backlogContract = {
	backlogReview: { input: z.object({}).strict(), output: backlogCardView },
	backlogReviewRun: {
		input: z.object({}).strict(),
		output: z.object({ started: z.number().nullable(), running: z.boolean() }),
	},
	backlogReviewClose: {
		input: taskIds,
		output: z.object({
			closed: z.array(z.string()),
			failed: z.array(z.object({ key: z.string(), message: z.string() })),
		}),
	},
	backlogReviewKeep: { input: taskIds, output: z.object({ kept: z.number() }) },
};
