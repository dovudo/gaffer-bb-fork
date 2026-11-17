import { z } from "zod";
import { Delivery, MAX_ANSWER } from "../owner-questions/index.js";
import { QuestionSource } from "../store/index.js";
import { identifier } from "./inputs.js";

export const questionView = z.object({
	id: z.number().int(),
	question: z.string(),
	blocking: z.boolean(),
	answer: z.string().nullable(),
	askedAt: z.number(),
	answeredAt: z.number().nullable(),
	source: z.enum(QuestionSource),
	// What the asker gave for the decision card (ADR 0068); absent when it gave none and from an older server.
	context: z.string().nullable().optional(),
	options: z
		.array(z.object({ label: z.string(), consequence: z.string() }))
		.optional(),
	// 0-based index into `options`.
	recommended: z.number().int().nullable().optional(),
	why: z.string().nullable().optional(),
});

export type QuestionViewData = z.infer<typeof questionView>;

// The owner's question queue (ADR 0057): a task's questions, and an answer to one of them.
export const questionContract = {
	questionList: {
		input: z.object({ key: identifier }).strict(),
		output: z.array(questionView),
	},
	questionAnswer: {
		input: z
			.object({
				id: z.number().int().min(1),
				answer: z.string().trim().min(1).max(MAX_ANSWER),
			})
			.strict(),
		output: z.object({
			delivery: z.enum(Delivery),
			note: z.string().nullable(),
			questions: z.array(questionView),
		}),
	},
};
