// Example of a task with requested changes followed by a review outage.
import type { BriefFacts } from "./types.js";

const criterion = (id: string, text: string) => ({
	id,
	text,
	status: "passed",
	evidence: "checked by the evaluator in round 1",
});

const action = (
	effect: string,
	label: string,
	does: string,
	takesText = false,
) => ({
	effect,
	label,
	does,
	takesText,
});

export const TP6_REASON =
	"AI review did not run: could not read the diff: git rev-parse HEAD: machine host_example123: Timed out waiting for command result";

export const TP6_FACTS: BriefFacts = {
	key: "TP-6",
	title: "Уточнить правила предупреждений",
	description:
		"Обновить правила проверки отчётов. Предупреждение должно появляться при пустом обязательном поле. Заполненные поля с нулевым значением должны проходить проверку.",
	goal: "Сделать предупреждения в отчётах точнее",
	criteria: [
		criterion(
			"c1",
			"npm run test:reports -- test/report-warnings.test.ts → exit 0",
		),
		criterion("c2", "Run the report checks with the sample records → exit 0"),
		criterion(
			"c3",
			"The sample with an empty required field produces one warning",
		),
		criterion("c4", "The sample with a zero value passes validation"),
		criterion("c5", "git diff -- src/report-schema.ts → empty"),
	],
	stage: "needs_human",
	stageTitle: "Needs human",
	parked: true,
	reason: TP6_REASON,
	actions: [
		action(
			"answer",
			"Ответить и продолжить",
			"агент получает ваш ответ и продолжает работу",
			true,
		),
		action(
			"aiRetry",
			"Повторить AI-ревью сейчас",
			"AI-ревью запускается ещё раз",
		),
		action(
			"toReview",
			"Проверю сам, без AI",
			"AI-ревью пропускается, задача ждёт вашей проверки",
		),
		action(
			"retry",
			"Начать с нуля",
			"всё с нуля: новая ветка и новый агент, прошлая работа не используется",
		),
		action(
			"rebuild",
			"Пересобрать с контекстом",
			"новый раунд с чистой копии основной ветки; агент получает эту ветку и историю задачи",
		),
		action(
			"investigate",
			"Разобраться в причине",
			"отдельный агент ищет причину и пишет отчёт; задача остаётся здесь",
		),
		action(
			"cancel",
			"Отменить задачу",
			"задача отменяется, агент останавливается",
		),
	],
	comments: [
		{
			author: "Sol · AI review",
			at: "2026-11-17T22:29:57.170Z",
			body: "**AI review (claude-opus-5-5), round 1/2: changes requested.** The warning treats zero values as empty.\n- report-warnings.ts:21 — The numeric zero should count as a valid value.",
		},
		{
			author: "Gaffer",
			at: "2026-11-17T22:29:58.186Z",
			body: "Gaffer: dispatched to claude-builder",
		},
		{
			author: "Gaffer",
			at: "2026-11-17T22:30:13.257Z",
			body: "Gaffer: stage verifying",
		},
		{
			author: "Sol · AI review",
			at: "2026-11-17T22:33:53.966Z",
			body: "**AI review did not run.** the reviewer gave no VERDICT line.",
		},
		{
			author: "Gaffer",
			at: "2026-11-18T00:30:38.326Z",
			body: "Gaffer: the AI review stopped on a connection or service failure; retried it by itself (3 of 3).",
		},
		{
			author: "Sol · AI review",
			at: "2026-11-18T01:15:59.996Z",
			body: `**${TP6_REASON}.** The task is unchecked and waits for your decision.`,
		},
	],
	questions: [],
	waitingSince: Date.parse("2026-11-18T01:16:00Z"),
	now: Date.parse("2026-11-19T12:00:00Z"),
	directory: "/work/projects/example/TP-6",
	branch: "gaffer/tp-6",
	workerThreadId: "thr_example456",
	workerTail: null,
	rules: [],
};

export const TP6_BRIEF = {
	goal: "Показывать предупреждение только при пропуске обязательных данных в отчёте.",
	now: "Последняя состоявшаяся проверка нашла лишние предупреждения для нулевых значений. Дальнейшие проверки прервались после потери связи с машиной.",
	question: "Отправить агента исправлять ложные срабатывания?",
	options: [
		{
			label: "Отправить агенту замечания ревью",
			outcome:
				"Агент исправляет ложные срабатывания, затем проверки и ревью идут заново; это ещё один круг работы.",
			action: "answer",
			message:
				"Исправь проверку в report-warnings.ts:21. Добавь примеры отчётов с пустым полем и с нулевым значением. Запусти npm run test:reports и закоммить правку.",
		},
		{
			label: "Повторить ревью сейчас",
			outcome:
				"Ревьюер посмотрит ту же версию; если исправлений нет, скорее всего снова попросит доработку.",
			action: "aiRetry",
			message: "",
		},
		{
			label: "Проверить самому, без ревью",
			outcome:
				"Задача ждёт вашей проверки; ложные срабатывания на обычных письмах останутся, если их не заметить.",
			action: "toReview",
			message: "",
		},
	],
	recommended: 0,
	why: "Ревью нашло настоящую ошибку, а исправления в ветке нет; повтор проверки ничего не изменит.",
	verified:
		"Последний коммит ветки — до ревью с замечаниями; рабочая копия чистая; машина проекта сейчас отвечает.",
	details:
		"Проверка прервалась после трёх попыток. Предыдущий обзор указал на report-warnings.ts:21. Критерии c1–c5 прошли на прошлом раунде.",
	stale: false,
	staleReason: "",
	rule: "Если ревью не состоялось из-за недоступной машины, а прошлое ревью просило правки — сначала отправлять правки агенту.",
};
