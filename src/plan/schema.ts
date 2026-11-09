import { z } from "zod";
import { PlanFlow, PlanStatus } from "./types.js";

const text = (max: number) => z.string().trim().min(1).max(max);

export const REF_RULE = "ref must be 1-40 chars of a-z, 0-9, - and _";

export const planTask = z.strictObject({
	ref: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, { message: REF_RULE }),
	title: text(200),
	description: text(10_000),
	acceptance: z.array(text(1000)).min(1).max(20),
	dependsOn: z.array(z.string()).max(30),
	flow: z.enum(PlanFlow),
});

export const plan = z.strictObject({
	summary: text(4000),
	tasks: z.array(planTask).min(1),
});

const model = z.strictObject({ provider: z.string(), model: z.string() });

// The epic's plan state, kept as JSON in epic_plans.
export const planRecord = z.strictObject({
	goal: z.string(),
	notes: z.string(),
	round: z.number().int().min(1),
	status: z.enum(PlanStatus),
	draft: plan.nullable(),
	// The plan a person sent back, shown to the next round's planner.
	previous: plan.nullable(),
	feedback: z.string().nullable(),
	model: model.nullable(),
	threadId: z.string().nullable(),
	error: z.string().nullable(),
	start: z.boolean(),
});
