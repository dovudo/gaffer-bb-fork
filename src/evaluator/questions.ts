import type { Contract } from "../contract/index.js";
import { CriterionStatus } from "../contract/index.js";
import { mentions } from "./mentions.js";

// A question to the owner as the evaluator's rules see it (ADR 0057).
export type OpenQuestion = {
	id: number;
	question: string;
	blocking: boolean;
	answer: string | null;
};

const SHOWN = 160;

const shown = (text: string) =>
	text.length <= SHOWN ? text : `${text.slice(0, SHOWN)}...`;

// Why `done` is refused while the owner owes an answer: a blocking question stands in the way of the whole task;
// a question that names (by id) a criterion that is not passed stands in the way of that criterion. A question
// the owner answered, or one that does not block and names nothing open, does not.
export const openQuestionProblems = (
	after: Contract,
	questions: readonly OpenQuestion[],
): string[] =>
	questions
		.filter((item) => item.answer === null)
		.flatMap((item) => {
			if (item.blocking) {
				return [
					`done is refused: question #${item.id} to the owner is still unanswered and blocks the task ("${shown(item.question)}"). Report owner with blocking true to wait for the answer, or continue with the criteria that do not depend on it`,
				];
			}

			const tied = after.criteria.find(
				(criterion) =>
					criterion.status !== CriterionStatus.Passed &&
					mentions(item.question, criterion.id),
			);

			return tied
				? [
						`done is refused: question #${item.id} to the owner is still unanswered and is about ${tied.id}, which is not passed ("${shown(item.question)}"). Wait for the answer (owner with blocking true) or continue`,
					]
				: [];
		});
