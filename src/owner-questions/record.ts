import { clipQuestion } from "../autonomy/clip.js";
import {
	CommentKind,
	type OwnerQuestion,
	type QuestionBrief,
	QuestionSource,
	type Store,
	type Task,
} from "../store/index.js";

// A runaway agent must not fill the owner's queue: this many open non-blocking questions per task at most.
export const MAX_OPEN_PER_TASK = 10;

export type Recorded =
	| { ok: true; question: OwnerQuestion; repeated: boolean }
	| { ok: false; reason: string };

const norm = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

// An agent's non-blocking question (CLI `ask --non-blocking`, ADR 0057): kept in the owner's queue, the task is
// not parked and no action runs. The same open question asked again is not recorded twice.
export const recordBuilderQuestion = (
	store: Pick<Store, "addOwnerQuestion" | "listOwnerQuestions" | "addComment">,
	task: Task,
	asked: string,
	threadId: string,
	brief?: QuestionBrief,
): Recorded => {
	const question = clipQuestion(asked);
	const open = store
		.listOwnerQuestions(task.id)
		.filter((item) => item.answer === null);
	const same = open.find((item) => norm(item.question) === norm(question));

	if (same) {
		return { ok: true, question: same, repeated: true };
	}

	if (open.length >= MAX_OPEN_PER_TASK) {
		return {
			ok: false,
			reason: `${task.key} already has ${open.length} unanswered questions; keep working on what you can and wait for the owner's answers`,
		};
	}

	const recorded = store.addOwnerQuestion({
		taskId: task.id,
		question,
		blocking: false,
		source: QuestionSource.Builder,
		...(brief ? { brief } : {}),
	});

	store.addComment({
		taskId: task.id,
		kind: CommentKind.Agent,
		authorName: threadId,
		threadId,
		body: `Agent question #${recorded.id} (does not block): ${question}`,
	});

	return { ok: true, question: recorded, repeated: false };
};

// The evaluator's `owner` verdict (ADR 0057): blocking or not it is kept in the queue. An identical open
// question is not recorded again (the evaluator may repeat it in the next round while the owner has not answered).
export const recordEvaluatorQuestion = (
	store: Pick<Store, "addOwnerQuestion" | "listOwnerQuestions">,
	taskId: string,
	asked: string,
	blocking: boolean,
	brief?: QuestionBrief,
): OwnerQuestion => {
	const question = clipQuestion(asked);
	const same = store
		.listOwnerQuestions(taskId)
		.find(
			(item) =>
				item.answer === null &&
				item.blocking === blocking &&
				norm(item.question) === norm(question),
		);

	return (
		same ??
		store.addOwnerQuestion({
			taskId,
			question,
			blocking,
			source: QuestionSource.Evaluator,
			...(brief ? { brief } : {}),
		})
	);
};

// The builder's blocking question (plain `ask`, ADR 0068): the task is parked by the `ask` action, and the question
// is kept in the queue too, so the decision card reads every question, with its options, from one place. Its comment
// was written by the ask; the same open question is not recorded twice.
export const recordBlockingQuestion = (
	store: Pick<Store, "addOwnerQuestion" | "listOwnerQuestions">,
	taskId: string,
	asked: string,
	brief?: QuestionBrief,
): OwnerQuestion => {
	const question = clipQuestion(asked);
	const same = store
		.listOwnerQuestions(taskId)
		.find(
			(item) =>
				item.answer === null &&
				item.blocking &&
				norm(item.question) === norm(question),
		);

	return (
		same ??
		store.addOwnerQuestion({
			taskId,
			question,
			blocking: true,
			source: QuestionSource.Builder,
			...(brief ? { brief } : {}),
		})
	);
};
