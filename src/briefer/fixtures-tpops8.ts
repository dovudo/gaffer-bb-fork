// Example of an operations task with an open, non-blocking question.
import type { BriefFacts } from "./types.js";

const NOW = Date.parse("2026-11-19T12:00:00Z");

export const TPOPS8_AGENT_QUESTION =
	"Куда встраивать импорт: в существующий DEM-413 report_import (решение csv_parse) или делать отдельный loadTableInternal с той же проверкой заголовков? Оба пути дублируют приём.";

export const TPOPS8_FACTS: BriefFacts = {
	key: "TPOPS-8",
	title: "Добавить импорт отчётов из CSV",
	description:
		"Принимать CSV с обязательными заголовками, проверять формат дат и показывать ошибки перед сохранением. Повторный импорт той же строки обновляет существующий отчёт.",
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
			author: "thr_example123",
			at: "2026-11-15T21:39:59.266Z",
			body: "В основной ветке уже есть импорт таблиц с проверкой заголовков. Для отчётов нужно добавить проверку дат. Отдельный загрузчик продублирует проверку заголовков.",
		},
		{
			author: "thr_example123",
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
	directory: "/work/projects/example/TPOPS-8",
	branch: null,
	workerThreadId: "thr_example123",
	workerTail:
		"Нашёл существующий загрузчик таблиц. Он проверяет заголовки, но ещё не принимает даты отчётов. Жду решения, дополнять его или делать новый загрузчик.",
	rules: [],
};

export const TPOPS8_BRIEF = {
	goal: "Научить систему загружать отчёты из таблиц",
	now: "Загрузчик таблиц уже работает. Агент ждёт решения, куда добавить приём отчётов.",
	question: "Дополнить текущий загрузчик таблиц или сделать отдельный?",
	options: [
		{
			label: "Дополнить текущий загрузчик",
			outcome:
				"Будет один путь загрузки таблиц. Нужно проверить, что прежние файлы по-прежнему принимаются.",
			action: "rework",
			message:
				"Ответ на вопрос #6: добавь проверку дат в report_import. Проверь прежние форматы, ошибочные заголовки и повторную загрузку строк.",
		},
		{
			label: "Сделать отдельный модуль, как в плане",
			outcome:
				"Загрузчики останутся раздельными. Проверку формата придётся поддерживать в двух местах.",
			action: "rework",
			message:
				"Ответ на вопрос #6: сделай отдельный загрузчик отчётов. Вынеси проверку заголовков в общий модуль и проверь оба пути.",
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
	why: "Дополнение текущего загрузчика сохраняет общую проверку таблиц.",
	verified:
		"Только по отчёту агента: рабочая папка пустая и без истории изменений, проверить код на этой машине нельзя.",
	details:
		"Существующий загрузчик проверяет заголовки. Дополнительная проверка дат нужна только для отчётов.",
	stale: false,
	staleReason: "",
	rule: null,
};
