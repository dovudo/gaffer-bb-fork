// Live task TP-6 (read 2026-11-19 with `bb gaffer-bb show TP-6` and `contract show`), at its stop of
// 2026-11-18 01:15: the AI review could not run (the project's machine timed out) after Gaffer retried it three
// times, while the last review that did run asked for changes. And the brief a good briefer would hand over.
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
	"AI review did not run: could not read the diff: git rev-parse HEAD: machine host_trbpquuuwa: Timed out waiting for command result";

export const TP6_FACTS: BriefFacts = {
	key: "TP-6",
	title:
		"Письма о безопасности и HOS: срочный черновик с эскалацией (risk=high, max urgency)",
	description:
		"Находка (a): DRV-101–110 получают общий черновик без срочности. Нужно добавить в convex/lib/mailAssistant распознавание safety и HOS: авария, травма, поломка на трассе, угроза жизни, усталость и лимит HOS, опасный груз, погода. Черновик для такого письма строится детерминированно и на языке письма: безопасно остановиться; при угрозе жизни звонить 911; связаться с диспетчером.",
	goal: "Письма о безопасности и HOS: срочный черновик с эскалацией (risk=high, max urgency)",
	criteria: [
		criterion(
			"c1",
			"npm run test:convex -- tests/convex/mailAssistantSafety.test.ts → exit 0",
		),
		criterion(
			"c2",
			"grep -F каждого тестового текста по tests/fixtures/mail-driver/cases.json → 0 совпадений",
		),
		criterion(
			"c3",
			'Офлайн-прогон DRV-101..DRV-110: draft.risk == "high", urgency максимальна',
		),
		criterion("c4", "TEMPLATE_VERSION повышен; npm run test:convex → exit 0"),
		criterion(
			"c5",
			"git diff -- convex/schema.ts convex/lib/mailAssistant/deployment.ts → пусто",
		),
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
			body: '**AI review (claude-opus-5-5), round 1/2: changes requested.** The detector over-matches ordinary freight mail and now overrides rate-confirmation import.\n- triage.ts:49 — Safety override runs before the rc_import branch.\n- safety.ts:38 — cargo_seal fires on standard instructions ("do not break the seal").\n- safety.ts:21 — Bare "robbed", "on fire" escalate everyday business mail.\n- safety.ts:22 — Bare "stalled"/"towing" escalate non-incidents.',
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
	directory: "/home/dov/gaffer-worktrees/tp/TP-6",
	branch: "gaffer/tp-6",
	workerThreadId: "thr_2dpiahqy3y",
	workerTail: null,
	rules: [],
};

export const TP6_BRIEF = {
	goal: "Письма водителей об аварии, усталости или опасности должны получать срочный ответ: остановиться, при угрозе жизни звонить 911, связаться с диспетчером.",
	now: "Последнее состоявшееся ревью нашло, что распознавание опасности срабатывает и на обычные деловые письма. Агент после этого почти не работал, а следующие проверки не прошли из-за недоступной машины проекта.",
	question: "Отправить агента исправлять ложные срабатывания?",
	options: [
		{
			label: "Отправить агенту замечания ревью",
			outcome:
				"Агент исправляет ложные срабатывания, затем проверки и ревью идут заново; это ещё один круг работы.",
			action: "answer",
			message:
				"Последнее AI-ревью (2026-11-17 22:29) запросило изменения, а в ветке gaffer/tp-6 после него новых коммитов нет. Исправь все находки: (1) convex/lib/mailAssistant/triage.ts:49 — проверка безопасности идёт раньше ветки rc_import, письмо с подтверждением ставки и пунктом про пломбу теперь не импортируется; (2) safety.ts:38 — cargo_seal срабатывает на обычные инструкции («do not break the seal», «пломбу не вскрывать», «el sello no debe romperse»); (3) safety.ts:21 — голые «robbed», «on fire», «dying», «fire in» поднимают тревогу на деловых письмах; (4) safety.ts:22 — голые «stalled», «towing» тоже. Добавь в tests/convex/mailAssistantSafety.test.ts почти-совпадения на каждый случай и тест, что подтверждение ставки с пунктом о пломбе по-прежнему идёт в rc_import. Все критерии c1–c5 должны остаться выполненными. Прогони npm run test:convex, закоммить и закончи раунд.",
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
		"Ветка gaffer/tp-6, остановка 2026-11-18 01:15: «could not read the diff: git rev-parse HEAD: machine host_trbpquuuwa: Timed out». Автоповторы 3 из 3 исчерпаны. Ревью с замечаниями — 2026-11-17 22:29 (claude-opus-5-5): triage.ts:49, safety.ts:21/22/38. После него сборка шла 15 секунд. Критерии c1–c5 оценщик отметил выполненными в раунде 1.",
	stale: false,
	staleReason: "",
	rule: "Если ревью не состоялось из-за недоступной машины, а прошлое ревью просило правки — сначала отправлять правки агенту.",
};
