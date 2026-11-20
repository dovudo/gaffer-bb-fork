// Live task TPOPS-8 (2026-11-19, read with `bb gaffer-bb show TPOPS-8` and `bb thread messages`): an ops task in
// `check` with the builder's non-blocking question #6, and the brief a good briefer would hand over for it.
import type { BriefFacts } from "./types.js";

const NOW = Date.parse("2026-11-19T12:00:00Z");

export const TPOPS8_AGENT_QUESTION =
	"Куда встраивать T5: в существующий TRA-413 mail_triage (decision rc_import -> расширить bol/pod/revised RC) или делать отдельный routeClassifiedEmailInternal поверх классификатора T4? Оба пути дублируют приём.";

export const TPOPS8_FACTS: BriefFacts = {
	key: "TPOPS-8",
	title:
		"Gmail T5: Маршрутизация и матчинг: категория → OCR → load (новый RC, revised RC, BOL/POD, invoice, tender)",
	description:
		'Расширить `ingestEmailEnvelopeInternal`/новый `routeClassifiedEmailInternal`: `rate_confirmation` → если `load_refs`/`provider_thread_id` совпадают с существующим load этого тенанта — документ с `intake_context: "revised_rate_confirmation"` через существующий версионный pipeline, иначе — draft load как сейчас. `bol`/`pod` → документ, OCR, привязка через `maybeLinkSupportingDocumentLoad`; `invoice`/`load_tender`/`other_freight` → только review-карточка. Merge в main = prod deploy, только с явного разрешения владельца.',
	goal: null,
	criteria: [],
	stage: "check",
	stageTitle: "Check",
	parked: false,
	reason: null,
	actions: [
		{
			effect: "accept",
			label: "Принять результат",
			does: "задача закрывается как готовая",
			takesText: false,
		},
		{
			effect: "rework",
			label: "Доработать по моему тексту",
			does: "агент получает ваш текст и начинает новый раунд работы",
			takesText: true,
		},
		{
			effect: "stop",
			label: "Остановить",
			does: "агент останавливается, задача ждёт в «К запуску», пока вы не нажмёте Start",
			takesText: false,
		},
		{
			effect: "backlog",
			label: "В бэклог",
			does: "агент останавливается, задача уходит в бэклог; ничего не запускается, вернётесь позже",
			takesText: false,
		},
		{
			effect: "cancel",
			label: "Отменить задачу",
			does: "задача отменяется, агент останавливается",
			takesText: false,
		},
	],
	comments: [
		{
			author: "You",
			at: "2026-11-15T21:39:08.635Z",
			body: "проверить актуальность этой задачи!",
		},
		{
			author: "thr_2z7vx369qg",
			at: "2026-11-15T21:39:59.266Z",
			body: "Проверка актуальности (main на 2026-11-13): задача актуальна, не сделана, но описание частично устарело. routeClassifiedEmailInternal нет; classification в схеме всё ещё literal rate_confirmation; T4-классификатор смержен, но не подключён. Новое: TRA-413 mail_triage (convex/mailPipeline.ts) уже принимает Gmail и для RC вызывает ingestEmailEnvelopeInternal + OCR, а bol/pod/invoice не маршрутизирует — нужно решить, где живёт T5. Версионный pipeline revised RC и тест уже есть в main.",
		},
		{
			author: "thr_2z7vx369qg",
			at: "2026-11-15T21:40:00.207Z",
			body: `Agent question #6 (does not block): ${TPOPS8_AGENT_QUESTION}`,
		},
	],
	questions: [
		{
			id: 6,
			question: TPOPS8_AGENT_QUESTION,
			blocking: false,
			answer: null,
			options: [],
		},
	],
	waitingSince: Date.parse("2026-11-15T21:40:05Z"),
	now: NOW,
	directory: "/home/dov/gaffer-ops/tpops/TPOPS-8",
	branch: null,
	workerThreadId: "thr_2z7vx369qg",
	workerTail:
		"Задача всё ещё актуальна: ничего из неё в `main` не сделано, но описание отчасти устарело. Я только проверил репозиторий через GitHub API и ничего не реализовывал. Появился второй путь маршрутизации: TRA-413, `convex/mailPipeline.ts` с таблицей `mail_triage`. Для RC он уже вызывает `ingestEmailEnvelopeInternal` и OCR. BOL, POD, invoice и tender он не маршрутизирует. Если владелец подтвердит точку встраивания, останется реализовать все критерии приёмки.",
	rules: [],
};

export const TPOPS8_BRIEF = {
	goal: "Научить приём почты разбирать письма о перевозках — подтверждения ставки, накладные, счета — и привязывать их к нужному грузу.",
	now: "Задача ещё не сделана и по-прежнему нужна, но за это время в основной версии появился свой разбор почты, который уже принимает подтверждения ставки. Агент не знает, достраивать его или делать отдельный модуль.",
	question:
		"Достраивать уже работающий разбор почты или делать отдельный модуль, как в плане?",
	options: [
		{
			label: "Достроить работающий разбор почты",
			outcome:
				"Один путь приёма писем без дублей; агент меняет уже работающий приём ставок, его придётся перепроверить.",
			action: "rework",
			message:
				"Ответ владельца на вопрос #6: встраивай T5 в существующий mail_triage из TRA-413 (convex/mailPipeline.ts). Расширь решение rc_import на revised RC, bol и pod; invoice, load_tender и other_freight направляй только в review-карточку. Отдельный routeClassifiedEmailInternal не делай. Классификатор T4 подключи внутри mail_triage. Выполни все критерии приёмки из описания (тесты TRA-379 зелёные, revised RC без второго load, BOL/POD с привязкой, поздний OCR не меняет подтверждённый load, cross-tenant). Слияние в main = выкладка в прод: не вливай без явного разрешения владельца. Доведи работу до конца без новых вопросов и коротко отчитайся.",
		},
		{
			label: "Сделать отдельный модуль, как в плане",
			outcome:
				"Совпадает с исходным планом, но писем будут касаться два пути приёма; позже их придётся сводить, это лишняя работа.",
			action: "rework",
			message:
				"Ответ владельца на вопрос #6: делай отдельный routeClassifiedEmailInternal поверх классификатора T4, как в спецификации. Подтверждения ставки из mail_triage (TRA-413) переведи на новый маршрутизатор, чтобы приём не дублировался. Выполни все критерии приёмки из описания. Слияние в main = выкладка в прод: не вливай без явного разрешения владельца. Доведи работу до конца без новых вопросов и коротко отчитайся.",
		},
		{
			label: "Отложить задачу",
			outcome:
				"Агент останавливается, задача уходит в бэклог; вернётесь, когда решите, как устроен приём почты.",
			action: "backlog",
			message: "",
		},
	],
	recommended: 0,
	why: "Разбор почты уже работает и принимает ставки; второй путь приёма удвоит работу и даст расхождения.",
	verified:
		"Только по отчёту агента: рабочая папка пустая и без истории изменений, проверить код на этой машине нельзя.",
	details:
		"Агент thr_2z7vx369qg, вопрос #6. В main (2026-11-13): routeClassifiedEmailInternal нет; email_intake_messages.classification — только rate_confirmation; классификатор T4 влит, но не подключён. TRA-413: convex/mailPipeline.ts, таблица mail_triage, для RC вызывает ingestEmailEnvelopeInternal + OCR, bol/pod/invoice/tender не маршрутизирует. Версионный pipeline revised RC и тест revisedRateConfirmationLifecycle уже в main. assigned_dispatcher_id сейчас — создатель подключения.",
	stale: false,
	staleReason: "",
	rule: null,
};
