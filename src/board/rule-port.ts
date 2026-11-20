import type { RulePort } from "../rules/index.js";
import { budgetStop } from "../ui/budget-option.js";
import {
	decisionBriefOf,
	ownerSubmission,
	runActionCall,
	runSubmission,
} from "../ui/index.js";
import { detailOf } from "./detail.js";
import { engineTaskOf } from "./engine-tasks.js";
import { boardHandlers } from "./handlers.js";
import { questionViewOf } from "./question-handlers.js";
import type { BoardPorts } from "./types.js";

// Who a decision by an owner rule is said to be by in the task's comments.
export const RULE_ACTOR = "Gaffer";

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

// The board's handlers as the card's «Ответить» reaches them over RPC: a built-in action through its own
// handler (the card's stageEffect), any other through runAction, an owner question's answer through questionAnswer.
const decisionPort = (
	handlers: ReturnType<typeof boardHandlers>,
	key: string,
	version: number,
	builtIn: (effect: string) => boolean,
) => ({
	effect: async (effect: string, comment?: string) => {
		try {
			if (!builtIn(effect)) {
				await handlers.runAction(runActionCall(key, version, effect, comment));
			} else if (effect === "rework") {
				await handlers.requestChanges({ key, comment: comment ?? "" });
			} else if (effect === "investigate") {
				await handlers.investigate({ key });
			} else {
				return `Gaffer: ${effect} is not run by an owner rule`;
			}

			return null;
		} catch (error) {
			return messageOf(error);
		}
	},
	answer: (questionId: number, text: string) =>
		handlers.questionAnswer({ id: questionId, answer: text }),
});

// The rule runner's view of the board (ADR 0077): a task's stop, and the card's «Ответить» with one option of the
// brief, run through the same handlers as the owner's, said to be by Gaffer.
export const rulePort = (ports: BoardPorts): RulePort => ({
	stop: async (taskId) => {
		const task = ports.store.getTaskById(taskId);
		const core = await engineTaskOf(ports, taskId).catch(() => undefined);

		if (!task || !core) {
			return null;
		}

		const detail = await detailOf(ports, task);
		const reason = core.data.reason ?? null;

		return {
			counter: core.counter,
			stage: core.stageName,
			reason,
			actions: detail.actions,
			busy: Boolean(core.effectName),
			budget:
				Boolean(core.data.budgetStage) || budgetStop(reason ?? "") !== null,
			goal: ports.store
				.listTasks({ projectId: task.projectId })
				.some((item) => item.parentTaskId === task.id),
		};
	},
	run: async (taskId, option) => {
		const task = ports.store.getTaskById(taskId);

		if (!task) {
			return "Gaffer: the task is gone";
		}

		const detail = await detailOf(ports, task);
		const questions = ports.store
			.listOwnerQuestions(taskId)
			.map(questionViewOf);
		const sent = ownerSubmission(
			decisionBriefOf(detail, questions),
			detail.actions,
			option,
			option.message,
		);
		const handlers = boardHandlers({ ...ports, actor: RULE_ACTOR });
		const builtIn = (effect: string) =>
			detail.actions.find((item) => item.effect === effect)?.builtIn ?? false;
		const done = await runSubmission(
			decisionPort(handlers, task.key, detail.task.version, builtIn),
			sent,
		);

		return done.refused;
	},
});
