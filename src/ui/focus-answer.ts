// How the Focus card and «Принять все рекомендации» (ADR 0074, 0091) answer a recommending row: the brief's option
// read once more right before it runs, or option `index` of a Hermes card's first decision.
import type { TaskDetail } from "../board/ui.js";
import type { HermesCardView } from "../hermes/view.js";
import { CHANGED_SINCE, sameStop } from "./accept-fresh.js";
import { ownerSubmission, readyBrief } from "./decision-owner.js";
import { runSubmission } from "./decision-run.js";
import type { DecisionBrief } from "./decision-types.js";
import type { FocusReads, FocusWrites } from "./focus-model.js";
import { defaultPicks, pickAnswer } from "./hermes-card.js";

export const OPTION_GONE = "Такого варианта больше нет.";
export const HERMES_REFUSED = "Hermes не принял ответ.";

type BriefPort = Pick<FocusWrites, "effect" | "answer" | "answered">;

// `text`: the owner's own words for an option that takes them; empty sends the brief's message.
export const answerBrief = async (
	reads: Pick<FocusReads, "task">,
	port: BriefPort,
	shown: { detail: TaskDetail; decision: DecisionBrief },
	pick: { index: number; text: string },
): Promise<string | null> => {
	const { detail, decision } = shown;
	const owner = readyBrief(decision.owner);
	const option = owner?.options[pick.index];

	if (!owner || !option) {
		return OPTION_GONE;
	}

	if (!sameStop(detail, await reads.task(detail.task.key))) {
		return CHANGED_SINCE;
	}

	const message = pick.text.trim() === "" ? option.message : pick.text;
	const sent = ownerSubmission(decision, detail.actions, option, message);
	const done = await runSubmission(port, sent);

	if (done.refused === null) {
		port.answered?.(owner, option);
	}

	return done.refused;
};

export const answerHermes = async (
	port: Pick<FocusWrites, "hermesAnswer">,
	view: HermesCardView,
	index: number | null,
): Promise<string | null> => {
	const { answer } = pickAnswer(view, defaultPicks(view), index, null);
	const done = await port.hermesAnswer(answer.choices, answer.text);

	return done.ok ? null : (done.message ?? HERMES_REFUSED);
};
