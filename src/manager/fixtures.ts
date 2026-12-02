import type { BoardSnapshot } from "./types.js";

// A board like the owner's: three projects, tasks that wait with a brief, running tasks and a goal.
export const BOARD: BoardSnapshot = {
	projects: [
		{
			prefix: "TPG",
			name: "ExampleProject Gaffer",
			lanes: [
				{ title: "Needs you", count: 6 },
				{ title: "Working", count: 1 },
			],
		},
		{
			prefix: "HRM",
			name: "Hermes",
			lanes: [{ title: "Needs you", count: 4 }],
		},
		{ prefix: "OC", name: "Sample inbox", lanes: [] },
	],
	waiting: [
		{
			key: "TPG-3",
			title: "TRA-463 · evaluate final code on driver cases",
			question:
				"Нужен ключ OpenRouter с подтверждённым лимитом. Откуда его взять?",
			recommended: "Взять ключ из ~/.config/tra-463/eval.env",
		},
		{
			key: "HRM-8",
			title: "Рассылки ExampleRegion и ExampleProject",
			question: "Что делать с лимитом ExampleProject?",
			recommended: null,
		},
	],
	running: [{ key: "TPG-7", title: "Fix the parser", lane: "Working" }],
	goals: [{ key: "TPG-10", title: "Ship TRA-463", done: 3, total: 7 }],
};

// The same board with far more tasks than fit.
export const bigBoard = (): BoardSnapshot => ({
	...BOARD,
	waiting: Array.from({ length: 120 }, (_, index) => ({
		key: `TPG-${index + 100}`,
		title: `A long task title number ${index} `.repeat(3),
		question: "Принять результат или вернуть агенту на доработку? ".repeat(4),
		recommended: "Принять: проверки прошли, ревью чистое. ".repeat(3),
	})),
	running: Array.from({ length: 60 }, (_, index) => ({
		key: `OC-${index}`,
		title: `Running task ${index}`,
		lane: "Working",
	})),
});
