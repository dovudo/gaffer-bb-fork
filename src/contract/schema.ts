import { z } from "zod";
import {
	CheckKind,
	CriterionStatus,
	GateKind,
	MAX_CRITERIA,
	Priority,
} from "./types.js";

const text = (max: number, what: string) =>
	z
		.string()
		.trim()
		.min(1, { message: `${what} must not be empty` })
		.max(max);

export const CRITERION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/;
const idField = z.string().regex(CRITERION_ID, {
	message: "id must be 1-20 chars of letters, digits, - and _",
});

export const check = z.strictObject({
	kind: z.enum(CheckKind),
	how: text(2000, "check.how (how it is verified)"),
});

// A stored criterion without a priority (written before ADR 0062) reads as a must.
const body = {
	text: text(1000, "text"),
	check,
	priority: z.enum(Priority).default(Priority.Must),
};

// A criterion as the owner writes it: the id may be left out. There is no status and no evidence: those
// belong to the evaluator, and a draft that carries them is refused (validateDraft).
export const criterionDraft = z.strictObject({
	id: idField.optional(),
	...body,
});

export const criterion = z.strictObject({
	id: idField,
	...body,
	status: z.enum(CriterionStatus),
	evidence: z.string().max(20_000).nullable(),
});

export const gate = z.strictObject({
	kind: z.enum(GateKind),
	note: text(1000, "note"),
});

const criteriaOf = <Item extends z.ZodType<{ priority: Priority }>>(
	item: Item,
) =>
	z
		.array(item)
		.min(1, { message: "at least one criterion is required" })
		.max(MAX_CRITERIA, {
			message: `at most ${MAX_CRITERIA} criteria are allowed`,
		})
		.refine(
			(list) =>
				list.length === 0 ||
				list.some((item) => item.priority === Priority.Must),
			{
				message: `at least one criterion must have priority "${Priority.Must}": done needs every must passed`,
			},
		);

const fields = {
	goal: text(5000, "goal"),
	gates: z.array(gate).max(20),
	assumptions: z.array(text(1000, "assumption")).max(50),
	outOfScope: z.array(text(1000, "out-of-scope line")).max(50),
	runbook: z.string().trim().max(20_000).nullable(),
};

// The stored contract.
export const contract = z.strictObject({
	...fields,
	criteria: criteriaOf(criterion),
});

// The owner's input; the lists and the runbook may be left out.
export const draft = z.strictObject({
	goal: fields.goal,
	criteria: criteriaOf(criterionDraft),
	gates: fields.gates.default([]),
	assumptions: fields.assumptions.default([]),
	outOfScope: fields.outOfScope.default([]),
	runbook: fields.runbook.default(null),
});

// One evaluator result for a criterion (ADR 0050).
export const evaluation = z.strictObject({
	id: idField,
	status: z.enum(CriterionStatus),
	evidence: z.string().max(20_000).nullable(),
});
