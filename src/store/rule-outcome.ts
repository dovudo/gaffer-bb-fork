import { z } from "zod";

// What became of the owner rule a stop's brief named (ADR 0077): the briefer named it (pending), Gaffer is running
// its option (applying) or ran it (applied); or Gaffer asks the owner after all: the option is one Gaffer always
// asks about (hard), the rule already decided this stop of the task last time (loop), the option was refused
// (failed), or the rule is gone or off (off).
export enum RuleOutcomeKind {
	Pending = "pending",
	Applying = "applying",
	Applied = "applied",
	Hard = "hard",
	Loop = "loop",
	Failed = "failed",
	Off = "off",
}

const outcome = z.object({
	ruleId: z.number().int(),
	kind: z.enum(RuleOutcomeKind),
	reason: z.string().nullable().default(null),
});

export type RuleOutcome = z.infer<typeof outcome>;

export const ruleOutcomeOf = (text: string | null): RuleOutcome | null => {
	try {
		const parsed = outcome.safeParse(JSON.parse(text ?? "null"));

		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
};

export const ruleOutcomeText = (value: RuleOutcome) => JSON.stringify(value);

// The stop is not settled yet: the rule may still decide it.
export const ruleUndecided = (value: RuleOutcome | null) =>
	value?.kind === RuleOutcomeKind.Pending ||
	value?.kind === RuleOutcomeKind.Applying;
