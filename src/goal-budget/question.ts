import type { OwnerQuestion, QuestionBrief } from "../store/index.js";
import { formatTokens } from "../ui/tokens.js";
import type { GoalLimit } from "./types.js";

export const STOP_LABEL = "Остановить оставшиеся задачи";

// What the goal may use after "raise by 50% and continue": half again above what it used or was allowed.
export const raisedGoalLimit = (used: number, limit: number) =>
	Math.ceil(Math.max(used, limit) * 1.5);

const raiseLabel = (used: number, limit: number) =>
	`Поднять на 50% (до ${formatTokens(raisedGoalLimit(used, limit))}) и продолжить`;

export const goalQuestionText = (used: number, limit: number) =>
	`Цель израсходовала ${formatTokens(used)} из ${formatTokens(limit)} токенов. Продолжать?`;

// The exact numbers ride in the context, so the answer can be applied to the limit it was asked about.
const CONTEXT = /^Задачи цели потратили (\d+) токенов при бюджете цели (\d+)\./;

export const goalQuestionBrief = (
	used: number,
	limit: number,
): QuestionBrief => ({
	context: `Задачи цели потратили ${used} токенов при бюджете цели ${limit}. Задачи, которые ещё не начаты, не стартуют, пока вы не ответите; начатые доводят свой раунд.`,
	options: [
		{
			label: raiseLabel(used, limit),
			consequence: `бюджет цели станет ${formatTokens(raisedGoalLimit(used, limit))}, задачи пойдут дальше`,
		},
		{
			label: STOP_LABEL,
			consequence: "не начатые задачи цели остановятся до вашего «Старт»",
		},
	],
	recommended: null,
	why: null,
});

type Asked = { used: number; limit: number; answer: string | null };

const askedOf = (item: OwnerQuestion): Asked | null => {
	const found = CONTEXT.exec(item.brief?.context ?? "");

	return found
		? { used: Number(found[1]), limit: Number(found[2]), answer: item.answer }
		: null;
};

const isStop = (answer: string) => answer.trim().startsWith("Остановить");

// The limit that applies now: the setting, raised by each answer that was not "stop"; a raise above a later
// setting is kept. Oldest first, so a stop applies to the limit it was asked about.
export const goalLimit = (
	questions: readonly OwnerQuestion[],
	base: number,
): GoalLimit => {
	const asked = questions.flatMap((item) => {
		const one = askedOf(item);

		return one ? [one] : [];
	});
	let limit = base;

	for (const item of asked) {
		if (item.answer !== null && !isStop(item.answer)) {
			limit = Math.max(limit, raisedGoalLimit(item.used, item.limit));
		}
	}

	return {
		limit,
		asked: asked.some((item) => item.limit === limit),
		stopped: asked.some(
			(item) =>
				item.limit === limit && item.answer !== null && isStop(item.answer),
		),
	};
};
