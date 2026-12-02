import type { WatchdogConfig } from "./types.js";

export const DEFAULT_STUCK_AFTER_HOURS = 4;
export const DEFAULT_STUCK_CHECK_MINUTES = 60;

const HOUR = 3_600_000;
const MINUTE = 60_000;

// The plugin settings of the watchdog (ADR 0086); a project turns it off with `settings set --watchdog off`.
export const WATCHDOG_SETTINGS = {
	stuckAfterHours: {
		type: "number",
		label:
			"Gaffer: a running task is stuck after this many hours without a sign of life",
		description:
			"A task in a stage where an agent or an effect works, with no new event in its agent thread and no move for this long, gets one nudge; still stuck as long again after it, it waits for you in Needs you.",
		default: DEFAULT_STUCK_AFTER_HOURS,
	},
	stuckCheckMinutes: {
		type: "number",
		label: "Gaffer: look for stuck tasks every this many minutes",
		description: "How often Gaffer looks for running tasks that hang.",
		default: DEFAULT_STUCK_CHECK_MINUTES,
	},
} as const;

const positive = (value: number | null | undefined) =>
	typeof value === "number" && Number.isFinite(value) && value > 0
		? value
		: null;

// Unreadable values fall back to the defaults, so a typo never makes every task stuck at once.
export const watchdogConfig = (values: {
	stuckAfterHours?: number | null;
	stuckCheckMinutes?: number | null;
}): WatchdogConfig => ({
	afterMs:
		(positive(values.stuckAfterHours) ?? DEFAULT_STUCK_AFTER_HOURS) * HOUR,
	everyMs:
		(positive(values.stuckCheckMinutes) ?? DEFAULT_STUCK_CHECK_MINUTES) *
		MINUTE,
});
