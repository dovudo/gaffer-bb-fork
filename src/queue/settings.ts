export const DEFAULT_MAX_RUNNING_TOTAL = 4;

// What the engine and the board read from the plugin settings.
export type QueueConfig = { maxTotal: number };

// The plugin setting of the queue's global limit (Settings → Installed plugins → Gaffer, or
// bb plugin config gaffer-bb set maxRunningTotal 6).
export const QUEUE_SETTINGS = {
	maxRunningTotal: {
		type: "number",
		label: "Gaffer: most tasks running at once, all projects",
		description:
			"Tasks in To start begin by themselves while fewer than this many run across all projects (a project's own max running applies as well). 0 keeps every queue manual.",
		default: DEFAULT_MAX_RUNNING_TOTAL,
	},
} as const;

// An unreadable value falls back to the default, so a typo never silently turns the queue off or wide open.
export const queueConfig = (values: {
	maxRunningTotal?: number | null;
}): QueueConfig => {
	const value = values.maxRunningTotal;

	return {
		maxTotal:
			typeof value === "number" && Number.isInteger(value) && value >= 0
				? value
				: DEFAULT_MAX_RUNNING_TOTAL,
	};
};
