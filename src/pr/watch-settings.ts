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
		label: "Gaffer: PR self-check, seconds",
		description:
			'How often the engine asks GitHub about the PRs of tasks in the "PR open" stage (merged: the task completes without a button). 0 turns it off; the "Check PR" button remains.',
		default: DEFAULT_POLL_SECONDS,
	},
	prPollMaxErrors: {
		type: "number",
		label: 'Gaffer: consecutive errors before "needs a decision"',
		description:
			'How many PR checks in a row may fail (gh, network) before the task moves to "needs a decision". One successful check resets the count.',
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
