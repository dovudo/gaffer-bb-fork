import { z } from "zod";
import { draft } from "../contract/index.js";
import { PlanFlow } from "../plan/types.js";
import { BriefSize } from "./types.js";

const text = (max: number, what: string) =>
	z
		.string()
		.trim()
		.min(1, { message: `${what} must not be empty` })
		.max(max);

export const option = z.strictObject({
	label: text(200, "option label"),
	consequence: text(500, "option consequence"),
});

export const question = z.strictObject({
	question: text(2000, "question"),
	options: z
		.array(option)
		.min(2, { message: "give 2 to 4 options" })
		.max(4, { message: "give 2 to 4 options" }),
	allowFreeText: z.boolean(),
});

// The brief as the model hands it over and the person edits it. `contract` is the contract module's own
// draft schema, not a copy of it.
export const risk = z.strictObject({
	risk: text(500, "risk"),
	handledBy: text(20, "handledBy"),
});

export const brief = z.strictObject({
	title: text(200, "title"),
	description: text(20_000, "description"),
	size: z.enum(BriefSize),
	flow: z.enum(PlanFlow),
	contract: draft,
	proposedCriteria: z.array(z.string().max(20)).max(20).default([]),
	risks: z.array(risk).max(10).default([]),
	questionsAsked: z.number().int().min(0).max(50),
});

// The same, for the first pass of validation: the contract is checked by `validateDraft`, which lists
// every problem of it with its path.
export const briefHead = brief.extend({ contract: z.unknown() });
