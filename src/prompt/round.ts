import { type Contract, CriterionStatus } from "../contract/index.js";
import {
	DECISIONS_FILE,
	NARROW_ROUND_RULE,
	PROGRESS_FILE,
} from "./autonomy.js";

// A fresh builder round: its number and what the evaluator asked for (ADR 0052).
export type Round = { number: number; next: string | null };

const todo = (value: Contract) =>
	value.criteria
		.filter((item) => item.status !== CriterionStatus.Passed)
		.map((item) => `- ${item.id}: ${item.text}`)
		.join("\n");

// The part of a round's start prompt after the anchor: read the files, the criteria still to do by id, the
// evaluator's instructions and the narrow-round rule. Built by code from the contract.
export const roundSection = (round: Round, value: Contract | undefined) =>
	[
		`This is round ${round.number}. You start with a fresh context: first read ${PROGRESS_FILE} and ${DECISIONS_FILE} in your working directory, they hold what earlier rounds did and decided.`,
		...(value
			? [`Criteria still to do:\n${todo(value) || "- none, check the state"}`]
			: []),
		round.next
			? `The evaluator's instructions for this round:\n${round.next}`
			: round.number > 1
				? "No new instructions from the evaluator: go on with the criteria still to do."
				: "No instructions from an evaluator yet: this is the first round.",
		NARROW_ROUND_RULE,
	].join("\n\n");
