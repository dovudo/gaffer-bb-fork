import type Database from "better-sqlite3";
import { type Mark, MarkState, openMarks } from "./marks.js";
import { messageOf } from "./message.js";
import {
	DIGEST_EVERY_MS,
	type OpenQuestionRef,
	questionsMessage,
} from "./questions.js";
import { createReminder } from "./remind.js";
import { createReturnPush, type ReturnFeed } from "./returns.js";
import { announces, type Notice, noticeOf } from "./stages.js";
import { type AskOf, NotifyMode, type Pending, type Send } from "./types.js";

export const WINDOW_MS = 60_000;
export const MAX_ATTEMPTS = 3;
// The brief of a stop arrives up to BRIEF_TIMEOUT_MS (5 min) after it; the push waits for it this long at most
// (ADR 0074), then goes out with the stop's own wording.
export const BRIEF_WAIT_MS = 6 * 60_000;

// A task as the projection pass saw it.
export type Seen = {
	taskId: string;
	key: string;
	title: string;
	stage: string;
	// The core counter of the stop: the brief of this stop has the same one.
	counter: number;
	// Whether the stage calls for a person under the task's pinned spec (StageRoles.attention).
	attention: boolean;
	reason: string | null;
	// A stop Gaffer handles by itself (an outage it retries, a conflict it resolves): not announced while it does.
	selfHealing: boolean;
};

export type NotifierDeps = {
	db: Database.Database;
	send: Send;
	mode: () => Promise<NotifyMode>;
	now: () => number;
	warn: (message: string) => void;
	windowMs?: number;
	// The unanswered non-blocking questions to the owner, oldest first (ADR 0057); absent sends no digest.
	questions?: () => OpenQuestionRef[];
	// What the owner is asked about a stop (the brief's question and recommendation, ADR 0074); absent words the
	// stage's label.
	ask?: (item: Seen) => AskOf;
	// Hours a task may wait for the owner before it is recalled once a day (ADR 0074); absent or 0 never.
	remindAfterHours?: () => Promise<number>;
	// Tasks the check before Review sent back (ADR 0083); absent pushes none.
	returns?: ReturnFeed;
};

const FIRST_SEEN = "questions_first_seen";
const SENT_AT = "questions_sent_at";
const RETRY_AT = "questions_retry_at";

const noticeFor = (seen: Seen) =>
	seen.selfHealing ? undefined : noticeOf(seen.stage, seen.attention);

const entryOf = (
	seen: Seen,
	notice: Notice,
	mark: Mark,
	asked: AskOf | undefined,
): Pending => ({
	taskId: seen.taskId,
	key: seen.key,
	title: seen.title,
	stage: mark.stage,
	label: notice.label,
	waits: notice.waits,
	reason: mark.reason,
	enteredAt: mark.enteredAt,
	ask: asked?.ask,
});

// Announces a task's entry into a stage that needs a person: once per entry (the mark outlives a restart),
// batched over a window into one summary, and a failed send is logged and never reaches the task (ADR 0045).
export const createNotifier = (deps: NotifierDeps) => {
	const marks = openMarks(deps.db);
	const windowMs = deps.windowMs ?? WINDOW_MS;
	const reminder = createReminder({ ...deps, marks, windowMs, noticeFor });
	const { returns } = deps;
	const returnPush = returns
		? createReturnPush({ ...deps, feed: returns, windowMs })
		: undefined;
	let list: Seen[] = [];

	const record = (item: Seen, mode: NotifyMode) => {
		const now = deps.now();
		const row = marks.get(item.taskId);
		const base = {
			taskId: item.taskId,
			stage: item.stage,
			reason: null,
			enteredAt: now,
			attempts: 0,
			retryAt: 0,
			remindedAt: 0,
		};

		const notice = noticeFor(item);

		if (!notice) {
			if (row?.stage !== item.stage || row.state !== MarkState.Idle) {
				marks.put({ ...base, state: MarkState.Idle });
			}

			return;
		}

		if (row && row.stage === item.stage && row.state !== MarkState.Idle) {
			return;
		}

		marks.put({
			...base,
			state: announces(mode, notice) ? MarkState.Pending : MarkState.Sent,
			reason: notice.reasoned ? item.reason : null,
		});
	};

	const flush = async (seen: Seen[], mode: NotifyMode) => {
		const byTask = new Map(seen.map((item) => [item.taskId, item]));
		const live: { seen: Seen; notice: Notice; mark: Mark }[] = [];

		for (const mark of marks.pending()) {
			const item = byTask.get(mark.taskId);
			const notice = item && noticeFor(item);

			if (
				item &&
				notice &&
				item.stage === mark.stage &&
				announces(mode, notice)
			) {
				live.push({ seen: item, notice, mark });
			} else {
				marks.put({ ...mark, state: MarkState.Dropped });
			}
		}

		const oldest = Math.min(...live.map((entry) => entry.mark.enteredAt));
		const now = deps.now();

		if (
			live.length === 0 ||
			now - oldest < windowMs ||
			live.some((entry) => entry.mark.retryAt > now)
		) {
			return;
		}

		const asked = live.map((entry) =>
			entry.notice.waits ? deps.ask?.(entry.seen) : undefined,
		);

		// A brief of a stop that is still being written holds the batch, each stop at most BRIEF_WAIT_MS.
		if (
			live.some(
				(entry, index) =>
					asked[index]?.final === false &&
					now - entry.mark.enteredAt < BRIEF_WAIT_MS,
			)
		) {
			return;
		}

		try {
			await deps.send(
				messageOf(
					live.map((entry, index) =>
						entryOf(entry.seen, entry.notice, entry.mark, asked[index]),
					),
				),
			);

			for (const { mark } of live) {
				marks.put({ ...mark, state: MarkState.Sent });
			}
		} catch (error) {
			deps.warn(`notify: could not send: ${String(error)}`);

			for (const { mark } of live) {
				const attempts = mark.attempts + 1;

				marks.put({
					...mark,
					attempts,
					retryAt: now + windowMs,
					state: attempts >= MAX_ATTEMPTS ? MarkState.Failed : mark.state,
				});
			}
		}
	};

	// The digest of the owner's open questions (ADR 0057): they accumulate for one window, go out as one message,
	// and the next one goes no sooner than DIGEST_EVERY_MS after it. Tasks that are done or gone are left out.
	// Times live in the marks' meta table, so a restart neither repeats nor loses the wait.
	const digest = async (seen: Seen[], mode: NotifyMode) => {
		const read = deps.questions;

		if (!read || mode === NotifyMode.Off) {
			return;
		}

		const live = new Map(
			seen
				.filter((item) => item.stage !== "done" && item.stage !== "canceled")
				.map((item) => [item.taskId, item]),
		);
		const open = read().filter((ref) => live.has(ref.taskId));
		const now = deps.now();

		if (open.length === 0) {
			marks.setMeta(FIRST_SEEN, undefined);

			return;
		}

		const first = Number(marks.meta(FIRST_SEEN) ?? now);

		marks.setMeta(FIRST_SEEN, String(first));

		const last = marks.meta(SENT_AT);
		const retry = Number(marks.meta(RETRY_AT) ?? 0);

		if (
			now - first < windowMs ||
			retry > now ||
			(last !== undefined && now - Number(last) < DIGEST_EVERY_MS)
		) {
			return;
		}

		try {
			await deps.send(questionsMessage(open));
			marks.setMeta(SENT_AT, String(now));
			marks.setMeta(FIRST_SEEN, undefined);
			marks.setMeta(RETRY_AT, undefined);
		} catch (error) {
			deps.warn(`notify: could not send the question digest: ${String(error)}`);
			marks.setMeta(RETRY_AT, String(now + windowMs));
		}
	};

	return {
		// Called by the projection pass for every task, each pass.
		task: (item: Seen) => {
			list.push(item);
		},
		// Called once the pass is over: records the entries seen, then sends what the window released.
		pass: async () => {
			const seen = list;
			list = [];

			if (!marks.baselined()) {
				for (const item of seen) {
					marks.put({
						taskId: item.taskId,
						stage: item.stage,
						state: noticeFor(item) ? MarkState.Sent : MarkState.Idle,
						reason: null,
						enteredAt: deps.now(),
						attempts: 0,
						retryAt: 0,
						remindedAt: 0,
					});
				}

				marks.baseline();

				return;
			}

			const mode = await deps.mode().catch((error: unknown) => {
				deps.warn(`notify: cannot read the setting: ${String(error)}`);

				return undefined;
			});

			if (mode === undefined) {
				return;
			}

			for (const item of seen) {
				record(item, mode);
			}

			marks.forget(seen.map((item) => item.taskId));
			await flush(seen, mode);
			await digest(seen, mode);
			await reminder.pass(seen, mode);
			await returnPush?.(seen, mode);
		},
	};
};

export type Notifier = ReturnType<typeof createNotifier>;
