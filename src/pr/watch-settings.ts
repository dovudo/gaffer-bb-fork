export const DEFAULT_POLL_SECONDS = 60;
export const DEFAULT_MAX_ERRORS = 5;
export const DEFAULT_BATCH = 5;

// What the engine reads each pass; `pollSeconds` 0 turns the self-check off.
export type PrWatchConfig = {
	pollSeconds: number;
	maxErrors: number;
	batch: number;
};

// The plugin settings of the PR self-check (Settings → Installed plugins → Gaffer, or
// bb plugin config gaffer-bb set prPollSeconds 120).
export const PR_WATCH_SETTINGS = {
	prPollSeconds: {
		type: "number",
		label: "Gaffer: самопроверка PR, секунд",
		description:
			"Как часто движок сам спрашивает GitHub о PR задач в стадии «PR открыт» (влит — задача завершается без кнопки). 0 — выключить, остаётся кнопка «Проверить PR».",
		default: DEFAULT_POLL_SECONDS,
	},
	prPollMaxErrors: {
		type: "number",
		label: "Gaffer: ошибок подряд до «нужно решение»",
		description:
			"Сколько проверок PR подряд могут не удаться (gh, сеть), прежде чем задача перейдёт в «нужно решение». Одна удачная проверка обнуляет счёт.",
		default: DEFAULT_MAX_ERRORS,
	},
} as const;

const whole = (value: number | null | undefined, least: number) =>
	typeof value === "number" && Number.isInteger(value) && value >= least
		? value
		: null;

// Unreadable values fall back to the defaults, so a typo in the settings never silently turns the check off.
export const prWatchConfig = (values: {
	prPollSeconds?: number | null;
	prPollMaxErrors?: number | null;
}): PrWatchConfig => ({
	pollSeconds: whole(values.prPollSeconds, 0) ?? DEFAULT_POLL_SECONDS,
	maxErrors: whole(values.prPollMaxErrors, 1) ?? DEFAULT_MAX_ERRORS,
	batch: DEFAULT_BATCH,
});
