import { DIGEST_OFF } from "./schedule.js";

const DEFAULT_TIME = "09:00";

// The plugin setting of the daily digest push (ADR 0074).
export const DIGEST_SETTINGS = {
	digestTime: {
		type: "string",
		label: "Gaffer: daily digest time",
		description: `HH:MM in the bb server's local time when the daily digest push goes out; ${DIGEST_OFF} sends none. Nothing is sent on a day when nothing happened and nothing waits.`,
		default: DEFAULT_TIME,
	},
} as const;

export const digestTimeOf = (value: string | null | undefined) =>
	value === null || value === undefined ? DEFAULT_TIME : value;
