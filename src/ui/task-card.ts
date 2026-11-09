import { Column } from "../board/ui.js";
import type { NowHintInput } from "./types.js";

const KEY_PATTERN = /^[A-Za-z][A-Za-z0-9]*-\d+$/;
const MAX_KEY_LENGTH = 200;

export const parseTaskKey = (raw: unknown) => {
	if (typeof raw !== "string") {
		return null;
	}

	const key = raw.trim();

	if (key.length === 0 || key.length > MAX_KEY_LENGTH) {
		return null;
	}

	return KEY_PATTERN.test(key) ? key : null;
};

export const isNotFound = (err: unknown) => {
	const message =
		err instanceof Error ? err.message : typeof err === "string" ? err : "";

	return /^no task /.test(message) || /^task \S+ not found$/.test(message);
};

const attemptText = (attempt: number | null | undefined) =>
	attempt != null && attempt > 1
		? `Implementing · attempt ${attempt}`
		: "Implementing";

// What a task that has not started waits for (ADR 0046).
export const waitingText = (blockedBy: readonly string[]) =>
	`waiting on: ${blockedBy.join(", ")}`;

export const nowHint = ({
	column,
	phase,
	attempt,
	stopping,
	blockedBy = [],
}: NowHintInput) => {
	if (stopping) {
		return "Stopping…";
	}

	switch (column) {
		case Column.Claiming:
			return "Preparing the worktree";
		case Column.Building:
			return attemptText(attempt);
		case Column.Verifying:
			return "Running verification";
		case Column.Review:
			return "Waiting for review";
		case Column.Merging:
			return phase === "resolve" ? "Resolving conflicts" : "Merging";
		case Column.NeedsHuman:
			return "Needs you";
		case Column.Backlog:
			return blockedBy.length > 0 ? waitingText(blockedBy) : "";
		case Column.Todo:
			return blockedBy.length > 0 ? waitingText(blockedBy) : "Queued";
		default:
			return "";
	}
};
