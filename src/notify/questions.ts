import { BOARD } from "./message.js";
import type { Message } from "./types.js";

// How often the digest of unanswered questions may go out again (ADR 0057).
export const DIGEST_EVERY_MS = 6 * 60 * 60_000;

// An unanswered, non-blocking question of a task that is still open.
export type OpenQuestionRef = { taskId: string; key: string };

const MAX_KEYS = 6;

// One message for all open questions: "N questions wait for you (KEY-1, KEY-2)". A task with several is named once.
export const questionsMessage = (refs: readonly OpenQuestionRef[]): Message => {
	const keys = [...new Set(refs.map((ref) => ref.key))];
	const shown = keys.slice(0, MAX_KEYS).join(", ");
	const more =
		keys.length > MAX_KEYS ? `, +${keys.length - MAX_KEYS} more` : "";
	const count = refs.length;

	return {
		title: `${count} ${count === 1 ? "question waits" : "questions wait"} for you (${shown}${more})`,
		body: `${BOARD}/all/board`,
	};
};
