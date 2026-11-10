import { ANSWER_PREFIX } from "./autonomy.js";
import { plainRules, workspaceRules } from "./rules.js";

// What the person answered to the builder's question (the `answer` effect); build steers it as an answer.
export const answerReason = (answer: string) => `${ANSWER_PREFIX}${answer}`;

const answerOf = (reason: string | null | undefined) =>
	reason?.startsWith(ANSWER_PREFIX) ? reason.slice(ANSWER_PREFIX.length) : null;

// Sent to the live build thread when the task re-enters building.
export const steerText = (
	reason: string | null | undefined,
	worktreePath: string,
	branch: string,
) => {
	const answer = answerOf(reason);
	const lead =
		answer === null
			? `Verify failed / changes requested: ${reason ?? "continue the task"}. Fix it in ${worktreePath} and commit.`
			: `The person answered your question: ${answer}. Continue the task in ${worktreePath} and commit.`;

	return `${lead} ${workspaceRules(worktreePath, branch)}`;
};

// The steer for a task without git (workdir block).
export const plainSteerText = (
	reason: string | null | undefined,
	directory: string,
) => {
	const answer = answerOf(reason);
	const lead =
		answer === null
			? `Changes requested: ${reason ?? "continue the task"}.`
			: `The person answered your question: ${answer}. Continue the task.`;

	return `${lead} ${plainRules(directory)}`;
};

export const reworkReason = (latestUserComment: string | undefined) =>
	latestUserComment
		? `changes requested: ${latestUserComment}`
		: "changes requested";

export const rebuildReason = (previous: string | null | undefined) =>
	`rebuild with context: ${previous ?? "none"}`;

const MAX_SHOWN = 300;

// Sent to the live builder thread when the owner answers one of its non-blocking questions (ADR 0057).
export const ownerAnswerText = (
	question: { id: number; question: string },
	answer: string,
) =>
	`The owner answered your question #${question.id} (${question.question.length <= MAX_SHOWN ? question.question : `${question.question.slice(0, MAX_SHOWN)}...`}): ${answer}\nUse it for the work that depended on it and go on with your task.`;
