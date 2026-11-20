import { MarkState, type Marks } from "./marks.js";
import { BODY_LIMIT, clip, cut, lineOf, TITLE_LIMIT } from "./message.js";
import type { Seen } from "./notifier.js";
import type { Notice } from "./stages.js";
import {
	type Ask,
	type AskOf,
	type Message,
	NotifyMode,
	type Send,
} from "./types.js";

// A task is recalled at most once a day while it keeps waiting (ADR 0074).
export const REMIND_EVERY_MS = 24 * 60 * 60_000;
const HOUR_MS = 60 * 60_000;
const RETRY_AT = "remind_retry_at";

type Deps = {
	marks: Marks;
	send: Send;
	now: () => number;
	warn: (message: string) => void;
	windowMs: number;
	noticeFor: (item: Seen) => Notice | undefined;
	ask?: (item: Seen) => AskOf;
	remindAfterHours?: () => Promise<number>;
};

// "Ждут вас больше 12 ч: ABC-1, ABC-2" and one line per task with its question.
export const reminderMessage = (
	hours: number,
	items: readonly { key: string; ask: Ask }[],
): Message => ({
	title: clip(
		`Ждут вас больше ${hours} ч: ${items.map((item) => item.key).join(", ")}`,
		TITLE_LIMIT,
	),
	body: cut(
		items.map((item) => lineOf(item.key, item.ask)).join("\n"),
		BODY_LIMIT,
	),
});

const hoursOf = async (deps: Deps) => {
	const hours = await deps.remindAfterHours?.().catch((error: unknown) => {
		deps.warn(`notify: cannot read remindAfterHours: ${String(error)}`);

		return 0;
	});

	return typeof hours === "number" && Number.isFinite(hours) && hours > 0
		? hours
		: 0;
};

// Tasks that were announced and still wait for the owner in the same stage entry after `hours`, each recalled
// once a day, go out as one message. A failed send is tried again after a window.
export const createReminder = (deps: Deps) => ({
	pass: async (seen: readonly Seen[], mode: NotifyMode) => {
		const hours = mode === NotifyMode.Off ? 0 : await hoursOf(deps);
		const now = deps.now();

		if (hours === 0 || Number(deps.marks.meta(RETRY_AT) ?? 0) > now) {
			return;
		}

		const due = seen.flatMap((item) => {
			const mark = deps.marks.get(item.taskId);
			const announced =
				mark?.state === MarkState.Sent || mark?.state === MarkState.Failed;

			return deps.noticeFor(item)?.waits &&
				mark &&
				announced &&
				mark.stage === item.stage &&
				now - mark.enteredAt >= hours * HOUR_MS &&
				(mark.remindedAt === 0 || now - mark.remindedAt >= REMIND_EVERY_MS)
				? [{ item, mark }]
				: [];
		});

		if (due.length === 0) {
			return;
		}

		const items = due.map(({ item, mark }) => ({
			key: item.key,
			ask: deps.ask?.(item).ask ?? {
				question: mark.reason ?? deps.noticeFor(item)?.label ?? "",
				recommended: null,
				now: null,
			},
		}));

		try {
			await deps.send(reminderMessage(hours, items));

			for (const { mark } of due) {
				deps.marks.put({ ...mark, remindedAt: now });
			}

			deps.marks.setMeta(RETRY_AT, undefined);
		} catch (error) {
			deps.warn(`notify: could not send the reminder: ${String(error)}`);
			deps.marks.setMeta(RETRY_AT, String(now + deps.windowMs));
		}
	},
});
