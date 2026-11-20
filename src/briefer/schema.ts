import { z } from "zod";

const owner = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).default("");

export const MAX_MESSAGE = 6000;

// One answer the owner can pick (ADR 0069): what it says and leads to, the stage action it runs, and the
// instruction the agent gets with it.
export const briefOption = z.strictObject({
	label: owner(60).describe(
		"Russian verb phrase for the button, e.g. «Встроить в текущий разбор почты»",
	),
	outcome: owner(140).describe(
		"Russian: what happens next if the owner picks this, with its cost or risk",
	),
	action: z
		.string()
		.trim()
		.min(1)
		.describe("Exactly one of the stage's action ids listed in your brief"),
	message: z
		.string()
		.trim()
		.max(MAX_MESSAGE)
		.default("")
		.describe(
			"For an action that takes text: the full, self-contained instruction the agent gets with this choice (may be long, any language the agent reads). Empty for an action that takes no text",
		),
});

// An owner rule that plainly covers this stop (ADR 0077): which rule, the option it picks, and why it applies.
export const appliedRule = z.strictObject({
	id: z
		.number()
		.int()
		.describe("The number of one of the owner's rules listed in your brief"),
	option: z
		.number()
		.int()
		.min(0)
		.max(2)
		.describe("0-based index of the option the rule picks"),
	why: owner(160).describe(
		"Russian: why this stop plainly matches the rule's condition, one sentence",
	),
});

// The briefer's report: the decision card for a person who never saw the task.
export const brief = z.strictObject({
	goal: owner(160).describe("Russian: the task's goal in one plain sentence"),
	now: owner(240).describe(
		"Russian: what happened and why the task waits, 1-2 sentences; the first sentence matters most",
	),
	question: owner(140).describe(
		"Russian: the one decision asked of the owner; for a task that only needs acceptance, «Принять результат?»",
	),
	options: z.array(briefOption).min(2).max(3),
	recommended: z
		.number()
		.int()
		.min(0)
		.max(2)
		.describe("0-based index of the option you recommend"),
	why: owner(160).describe("Russian: why you recommend it, one sentence"),
	verified: optional(300).describe(
		"Russian: what you checked yourself on the machine and what you saw; empty if nothing",
	),
	details: optional(1200).describe(
		"Russian: the technical facts (file paths, identifiers, ticket ids, commits); the only field for them",
	),
	stale: z
		.boolean()
		.default(false)
		.describe(
			"true when the task is already done elsewhere, overtaken or no longer needed",
		),
	staleReason: optional(160).describe(
		"Russian: why it is stale; required when stale",
	),
	rule: z
		.string()
		.trim()
		.max(200)
		.nullable()
		.default(null)
		.describe(
			"Russian, optional: a general rule Gaffer could apply next time instead of asking, e.g. «конфликт только в файлах заметок — разрешать самому»",
		),
	appliedRule: appliedRule
		.nullable()
		.default(null)
		.describe(
			"Only when one of the owner's rules plainly covers this stop; null when none does or you are in doubt",
		),
});
