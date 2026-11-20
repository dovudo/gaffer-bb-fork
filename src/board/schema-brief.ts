import { z } from "zod";
import { brief } from "../briefer/schema.js";
import { BriefState } from "../store/brief-state.js";
import { RuleOutcomeKind } from "../store/rule-outcome.js";

// The owner brief of the task's current stop (ADR 0069): being made, ready or given up; `since` is when the
// task started waiting. `brief` is set only when it is ready, `error` only when it failed.
export const briefView = z.object({
	state: z.enum(BriefState),
	since: z.number().nullable(),
	brief: brief.nullable(),
	// Why the brief was given up, set only when it failed; absent from an older server.
	error: z.string().nullable().optional(),
	// What became of the owner rule the brief named (ADR 0077); null without one, absent from an older server.
	ruleOutcome: z
		.object({
			ruleId: z.number(),
			kind: z.enum(RuleOutcomeKind),
			reason: z.string().nullable(),
		})
		.nullable()
		.optional(),
});

export type BriefView = z.infer<typeof briefView>;

// A decision Gaffer took by an owner rule, as the task panel shows it (ADR 0077); `ruleText` and `ruleEnabled` are
// null once the rule was removed.
export const ruleUseView = z.object({
	id: z.number(),
	ruleId: z.number(),
	ruleText: z.string().nullable(),
	ruleEnabled: z.boolean().nullable(),
	optionLabel: z.string(),
	at: z.number(),
	wrong: z.boolean(),
});

export type RuleUseView = z.infer<typeof ruleUseView>;
