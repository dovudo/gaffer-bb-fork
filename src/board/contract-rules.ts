import { z } from "zod";
import { WrongChoice } from "../rules/wrong-choice.js";
import { identifier } from "./inputs.js";

// One owner rule as the «Правила» panel shows it (ADR 0077); `project` is null for a rule of every project.
export const ruleView = z.object({
	id: z.number(),
	project: z
		.object({ id: z.string(), prefix: z.string(), name: z.string() })
		.nullable(),
	text: z.string(),
	prefer: z.string(),
	sourceTask: z.string().nullable(),
	sourceAt: z.number().nullable(),
	enabled: z.boolean(),
	uses: z.number(),
	lastUsedAt: z.number().nullable(),
	wrong: z.number(),
});

export type RuleView = z.infer<typeof ruleView>;

const ruleId = z.object({ id: z.number().int() }).strict();
const ruleText = z.string().trim().min(1).max(2000);

// The owner's rules (ADR 0077): the panel's list and edits, a rule saved from an answer, «Экспорт», and
// «Это было неверно» on a decision taken by one.
export const rulesContract = {
	rulesList: { input: z.object({}).strict(), output: z.array(ruleView) },
	ruleAdd: {
		input: z
			.object({
				text: ruleText,
				projectId: identifier.nullable(),
				prefer: z.string().max(200).optional(),
				sourceTask: identifier.nullable().optional(),
			})
			.strict(),
		output: ruleView,
	},
	ruleEdit: {
		input: z.object({ id: z.number().int(), text: ruleText }).strict(),
		output: ruleView,
	},
	ruleEnable: {
		input: z.object({ id: z.number().int(), enabled: z.boolean() }).strict(),
		output: ruleView,
	},
	ruleRemove: { input: ruleId, output: z.object({ ok: z.literal(true) }) },
	rulesExport: {
		input: z.object({}).strict(),
		output: z.object({ markdown: z.string() }),
	},
	ruleWrong: {
		input: z
			.object({
				useId: z.number().int(),
				choice: z.enum(WrongChoice),
				text: ruleText.optional(),
			})
			.strict(),
		output: z.object({ rule: ruleView, autoDisabled: z.boolean() }),
	},
};
