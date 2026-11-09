import { z } from "zod";
import { planTask } from "../plan/index.js";
import { identifier } from "./inputs.js";

const planItem = planTask.extend({
	depth: z.number(),
	key: z.string().nullable(),
});

export const planViewSchema = z.object({
	status: z.string(),
	round: z.number(),
	goal: z.string(),
	notes: z.string(),
	feedback: z.string().nullable(),
	error: z.string().nullable(),
	model: z.string().nullable(),
	summary: z.string().nullable(),
	tasks: z.array(planItem),
	editable: z.boolean(),
});

export type PlanViewData = z.infer<typeof planViewSchema>;

const refField = z.string().min(1).max(60);

// Goals and their plans (ADR 0042). planCreate starts a planner thread; the edits change only the draft.
export const planContract = {
	planCreate: {
		input: z
			.object({
				tracker: identifier,
				goal: z.string().trim().min(1).max(50_000),
				notes: z.string().max(50_000).optional(),
				title: z.string().trim().min(1).max(500).optional(),
			})
			.strict(),
		output: z.object({ key: z.string() }),
	},
	planGet: {
		input: z.object({ key: identifier }).strict(),
		output: planViewSchema.nullable(),
	},
	planEdit: {
		input: z
			.object({
				key: identifier,
				ref: refField,
				title: z.string().trim().min(1).max(500).optional(),
				description: z.string().trim().min(1).max(50_000).optional(),
			})
			.strict(),
		output: planViewSchema,
	},
	planRemove: {
		input: z
			.object({
				key: identifier,
				ref: refField,
				rewire: z.boolean().optional(),
			})
			.strict(),
		output: planViewSchema,
	},
};
