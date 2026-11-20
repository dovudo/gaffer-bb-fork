import { answerQuestion } from "../owner-questions/index.js";
import type { OwnerQuestion } from "../store/index.js";
import type { QuestionViewData } from "./contract-questions.js";
import { requireTaskByKey } from "./detail.js";
import type { BoardPorts } from "./types.js";
import { PERSON } from "./types.js";

export const questionViewOf = (item: OwnerQuestion): QuestionViewData => ({
	id: item.id,
	question: item.question,
	blocking: item.blocking,
	answer: item.answer,
	askedAt: Date.parse(item.askedAt),
	answeredAt: item.answeredAt === null ? null : Date.parse(item.answeredAt),
	source: item.source,
	...(item.brief ?? {}),
});

const listOf = (ports: BoardPorts, taskId: string) =>
	ports.store.listOwnerQuestions(taskId).map(questionViewOf);

export const questionHandlers = (ports: BoardPorts) => ({
	questionList: async (input: { key: string }) =>
		listOf(ports, requireTaskByKey(ports, input.key).id),
	questionAnswer: async (input: { id: number; answer: string }) => {
		const answered = await answerQuestion(ports, {
			id: input.id,
			answer: input.answer,
			author: ports.actor ?? PERSON,
		});

		if (!answered.ok) {
			throw new Error(`Gaffer: ${answered.reason}`);
		}

		return {
			delivery: answered.delivery,
			note: answered.note,
			questions: listOf(ports, answered.question.taskId),
		};
	},
});
