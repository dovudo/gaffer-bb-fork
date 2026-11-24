// The decision card written by the briefer (ADR 0069): which brief it shows, and what "Ответить" sends for an
// option of the brief. The owner's own text goes as on today's card (`submission`).
import type { BriefView } from "../board/schema-brief.js";
import type { LayoutAction } from "../board/ui.js";
import { BriefState } from "../store/brief-state.js";
import { commentNeeded, optionComment } from "./comment-needed.js";
import { effectOption } from "./decision-options.js";
import { type Submission, SubmitCall } from "./decision-submit.js";
import { AnswerTo, type DecisionBrief } from "./decision-types.js";

export type OwnerBrief = NonNullable<BriefView["brief"]>;
export type OwnerOption = OwnerBrief["options"][number];

// A ready brief of the current stop, else null: then today's card is shown.
export const readyBrief = (view: BriefView | null | undefined) =>
	view && view.state === BriefState.Ready ? view.brief : null;

// Why the brief of the stop failed, for today's card next to «Разобрать заново»; null unless it failed.
export const failedBrief = (view: BriefView | null | undefined) =>
	view?.state === BriefState.Failed
		? `Разбор не получился: ${view.error ?? "причина не записана"}`
		: null;

// A brief is being written: today's card says «Готовлю разбор…».
export const preparingBrief = (view: BriefView | null | undefined) =>
	view?.state === BriefState.Queued || view?.state === BriefState.Running;

// The option's action with its message. When today's card answers an open owner question and the option runs the
// action that answer goes through (a parked task's `answer`, or the `rework` that follows an answer), the message
// is the answer to that question, so the question is closed as today. An action that takes no text gets none.
export const ownerSubmission = (
	fallback: DecisionBrief,
	actions: readonly LayoutAction[],
	option: OwnerOption,
	message: string,
): Submission => {
	const target = fallback.answer;
	const text = message.trim();

	if (
		target?.to === AnswerTo.Question &&
		text !== "" &&
		(option.action === "answer" || option.action === target.next)
	) {
		return {
			call: SubmitCall.Answer,
			questionId: target.questionId,
			text,
			next: target.next
				? {
						effect: target.next,
						comment: `Ответ на вопрос #${target.questionId}: ${text}`,
					}
				: null,
		};
	}

	const action = actions.find((item) => item.effect === option.action);

	// An action that needs text never goes without it: an empty message sends the option's own words.
	return action && commentNeeded(action)
		? {
				call: SubmitCall.Effect,
				effect: option.action,
				comment: text === "" ? optionComment(option) : text,
			}
		: { call: SubmitCall.Effect, effect: option.action };
};

// Every action of the stage as a card option, for "⋯" and to know which option takes a second press.
export const stageOptions = (actions: readonly LayoutAction[]) =>
	actions.map((action) => effectOption(action, false));

const MINUTE_MS = 60_000;

// How long the task has waited, short and in Russian: «3 д», «5 ч», «12 мин», «только что».
export const waitedRu = (since: number, now: number) => {
	const minutes = Math.floor(Math.max(0, now - since) / MINUTE_MS);

	if (minutes < 1) {
		return "только что";
	}

	if (minutes < 60) {
		return `${minutes} мин`;
	}

	return minutes < 24 * 60
		? `${Math.floor(minutes / 60)} ч`
		: `${Math.floor(minutes / (24 * 60))} д`;
};
