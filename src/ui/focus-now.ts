// The goal line and «Что сейчас / почему остановилась» of the Focus decision card (ADR 0091), in plain Russian,
// from the briefer's brief when it is ready (ADR 0069), else from the decision card's own reading of the stop.
import { clipLine, firstSentences } from "./decision-happened.js";

const REVIEW_NOW =
	"Работа закончена и прошла проверку перед Review; результат ждёт твоего решения.";
const WAITS = "Задача ждёт твоего решения.";

// The brief's goal, else the first sentence of the task text, else its title.
export const goalLine = (
	task: { title: string; description: string },
	briefGoal: string | null,
) =>
	briefGoal ?? firstSentences(task.description, 1)[0] ?? clipLine(task.title);

export type NowInput = {
	briefNow: string | null;
	// An effect threw: its name and what it said.
	effectError: { effect: string; message: string } | null;
	review: boolean;
	// The decision card's «what happened» lines (decisionBriefOf); empty when it has none.
	happened: readonly string[];
};

export const nowOf = (input: NowInput): string => {
	if (input.briefNow !== null) {
		return input.briefNow;
	}

	if (input.effectError) {
		const said = firstSentences(input.effectError.message, 1)[0] ?? "";

		return `Шаг «${input.effectError.effect}» упал с ошибкой. ${said}`.trim();
	}

	if (input.review) {
		return REVIEW_NOW;
	}

	return input.happened.length > 0 ? input.happened.join(" ") : WAITS;
};
