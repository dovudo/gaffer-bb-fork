// The decision card's Russian words for stage actions: a short label and what the action really does, read
// from the flows' blocks (claude-sol, ops, planner). An unknown action keeps its own label.
import type { LayoutAction } from "../board/ui.js";

const LABEL: Readonly<Record<string, string>> = {
	accept: "Принять результат",
	approve: "Одобрить и влить",
	rework: "Доработать по моему тексту",
	reworkPr: "Доработать по моему тексту",
	rebuild: "Пересобрать с контекстом",
	raiseBudget: "Поднять бюджет и продолжить",
	retry: "Начать с нуля",
	restart: "Начать заново",
	aiRetry: "Повторить AI-ревью сейчас",
	evalRetry: "Повторить оценку сейчас",
	verifyRetry: "Повторить проверки сейчас",
	toReview: "Проверю сам, без AI",
	investigate: "Разобраться в причине",
	adopt: "Принять ветку как есть",
	markMerged: "Уже влито",
	answer: "Ответить и продолжить",
	stop: "Остановить",
	backlog: "В бэклог",
	cancel: "Отменить задачу",
	wakeNow: "Проверить сейчас",
	checkPr: "Проверить PR",
	approvePlanStart: "Утвердить план и запустить",
	approvePlan: "Утвердить план без запуска",
	rewritePlan: "Переписать план",
	epicDone: "Цель выполнена",
	replan: "Спланировать заново",
};

const TO_BACKLOG =
	"агент останавливается, задача уходит в бэклог; ничего не запускается, вернётесь позже";
const TO_TODO =
	"агент останавливается, задача ждёт в «К запуску», пока вы не нажмёте Start";
const TO_CANCELED = "задача отменяется, агент останавливается";

// Where a move action leaves the task (LayoutAction.target, from the flow's goto/stopThen/notify block).
const TARGET: Readonly<Record<string, string>> = {
	done: "задача закрывается как готовая",
	backlog: TO_BACKLOG,
	todo: TO_TODO,
	canceled: TO_CANCELED,
	needs_human: "задача переходит к вам вручную",
};

// Actions whose block does not move the task by a target, or whose target needs more words.
const EFFECT: Readonly<Record<string, string>> = {
	approve:
		"Gaffer вливает ветку в основную (или открывает PR, если так настроен проект)",
	rework: "агент получает ваш текст и начинает новый раунд работы",
	reworkPr: "агент получает ваш текст и дорабатывает ветку PR",
	rebuild:
		"новый раунд с чистой копии основной ветки; агент получает эту ветку и историю задачи",
	raiseBudget:
		"бюджет задачи поднимается в полтора раза, агент продолжает с контекстом",
	retry:
		"всё с нуля: новая ветка и новый агент, прошлая работа не используется",
	restart: "задача запускается заново с подготовки рабочей папки",
	aiRetry: "AI-ревью запускается ещё раз",
	evalRetry: "оценщик проверяет критерии ещё раз",
	verifyRetry: "проверки проекта запускаются ещё раз на той же ветке",
	toReview: "AI-ревью пропускается, задача ждёт вашей проверки",
	investigate:
		"отдельный агент ищет причину и пишет отчёт; задача остаётся здесь",
	adopt: "ветка принимается как есть и вливается",
	answer: "агент получает ваш ответ и продолжает работу",
	wakeNow: "задача проверяется сейчас, не дожидаясь срока",
	checkPr: "Gaffer проверяет PR сейчас",
	approvePlanStart: "план утверждается, задачи создаются и запускаются",
	approvePlan: "план утверждается, задачи создаются, но не запускаются",
	rewritePlan: "планировщик переписывает план по вашему тексту",
	replan: "планировщик составляет план заново",
	gateRetry: "решение об одобрении принимается ещё раз",
	mergeRetry: "слияние запускается ещё раз",
	prRetry: "PR открывается ещё раз",
	// The board's built-in stop controls carry no target; their blocks are the same stopThen moves.
	stop: TO_TODO,
	backlog: TO_BACKLOG,
	cancel: TO_CANCELED,
};

export const actionLabel = (action: LayoutAction) =>
	LABEL[action.effect] ?? action.label;

// What the action does, true to its block: a known target first (accept = goto done closes the task), then the
// effect's own words, then a change request's, then the stage it moves to, then its own label.
export const actionConsequence = (action: LayoutAction): string => {
	const byTarget =
		action.target === undefined ? undefined : TARGET[action.target];

	return (
		byTarget ??
		EFFECT[action.effect] ??
		(action.needsComment
			? "агент получает ваш текст и продолжает"
			: action.target
				? `задача переходит в стадию «${action.target}»`
				: action.label)
	);
};
