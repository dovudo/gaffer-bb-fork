import {
	type Contract,
	CriterionStatus,
	isWant,
	WANT_MARK,
} from "../contract/index.js";
import {
	DECISIONS_FILE,
	NARROW_ROUND_RULE,
	PROGRESS_FILE,
} from "./autonomy.js";
import { trizParts } from "./triz.js";

// An answer the owner gave to a question of this task (ADR 0057).
export type OwnerAnswer = { id: number; question: string; answer: string };

// A fresh builder round: its number and what the evaluator asked for (ADR 0052). `answers`: what the owner
// answered so far; absent or empty gives no section and a prompt byte for byte as before.
export type Round = {
	number: number;
	next: string | null;
	answers?: OwnerAnswer[];
};

const MAX_ANSWERS = 10;
const MAX_QUESTION_SHOWN = 300;
const MAX_ANSWER_SHOWN = 1500;

const clipText = (text: string, limit: number) =>
	text.length <= limit ? text : `${text.slice(0, limit)}...`;

// The owner's answers for a fresh round, newest last: a fresh round has no memory, so every answer so far
// stays in the prompt (the most recent few, each cut). Unanswered questions give nothing.
export const ownerAnswersOf = (
	questions: readonly {
		id: number;
		question: string;
		answer: string | null;
	}[],
): OwnerAnswer[] =>
	questions
		.flatMap((item) =>
			item.answer === null
				? []
				: [{ id: item.id, question: item.question, answer: item.answer }],
		)
		.slice(-MAX_ANSWERS);

// The prompt section `Answers from the owner`; empty text when there are none (the caller adds no section).
export const answersText = (answers: readonly OwnerAnswer[] | undefined) =>
	!answers || answers.length === 0
		? ""
		: [
				"The owner answered these questions. They are decisions: use them and do not ask again.",
				...answers.map(
					(item) =>
						`- Question #${item.id}: ${clipText(item.question, MAX_QUESTION_SHOWN)}\n  Answer: ${clipText(item.answer, MAX_ANSWER_SHOWN)}`,
				),
			].join("\n");

const todo = (value: Contract) =>
	value.criteria
		.filter((item) => item.status !== CriterionStatus.Passed)
		.map((item) => `- ${item.id}: ${item.text}${isWant(item) ? WANT_MARK : ""}`)
		.join("\n");

// The contradiction and the ideal final result of a round that must take a different approach (ADR 0062), or
// nothing when the evaluator's instructions do not carry them.
const pivotTop = (next: string | null): string[] => {
	const parts = next ? trizParts(next) : null;

	return parts
		? [
				`A different approach is required this round.\nContradiction: ${parts.contradiction}\nIdeal final result: ${parts.ideal}`,
			]
		: [];
};

// The part of a round's start prompt after the anchor: read the files, the criteria still to do by id, the
// evaluator's instructions and the narrow-round rule. Built by code from the contract.
export const roundSection = (round: Round, value: Contract | undefined) =>
	[
		...pivotTop(round.next),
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
