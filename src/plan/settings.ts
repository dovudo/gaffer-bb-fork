import type { ModelChoice } from "../import/index.js";
import { parseModelList } from "../import/settings.js";

export const DEFAULT_PLANNER_MODELS: ModelChoice[] = [
	{ provider: "claude-code", model: "claude-opus-5-5" },
	{ provider: "codex", model: "gpt-6.1-sol" },
];

export const DEFAULT_MAX_TASKS = 15;

const MAX_ALLOWED = 50;

// The plugin settings of the planner (Settings → Installed plugins → Gaffer).
export const PLANNER_SETTINGS = {
	plannerModels: {
		type: "string",
		label: "Планировщик: модели (цель → план)",
		description:
			"provider/model по одной в строке, по порядку предпочтения; берётся первая доступная. Нужна сильная модель.",
		experimental_multiline: true,
		default: DEFAULT_PLANNER_MODELS.map(
			(choice) => `${choice.provider}/${choice.model}`,
		).join("\n"),
	},
	plannerMaxTasks: {
		type: "number",
		label: "Планировщик: максимум задач в плане",
		description:
			"План длиннее этого отклоняется; планировщик исправляет его сам.",
		default: DEFAULT_MAX_TASKS,
	},
} as const;

export const plannerModels = (text: string | null | undefined) =>
	parseModelList(text, DEFAULT_PLANNER_MODELS);

export const plannerMaxTasks = (value: number | null | undefined) =>
	value !== null &&
	value !== undefined &&
	Number.isInteger(value) &&
	value >= 1 &&
	value <= MAX_ALLOWED
		? value
		: DEFAULT_MAX_TASKS;
