import { ReviewMode } from "./types.js";

// The plugin setting of the weekly backlog review (ADR 0079).
export const BACKLOG_REVIEW_SETTINGS = {
	backlogReview: {
		type: "select",
		label: "Gaffer: weekly backlog review",
		description:
			"weekly: once a week an agent looks at backlog tasks older than a week and lists in the Inbox the ones that look stale; nothing is closed without you. off: only from «Проверить бэклог».",
		options: Object.values(ReviewMode),
		default: ReviewMode.Weekly,
	},
} as const;

export const reviewModeOf = (value: string | null | undefined): ReviewMode =>
	value === ReviewMode.Off ? ReviewMode.Off : ReviewMode.Weekly;
