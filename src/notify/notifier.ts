import type Database from "better-sqlite3";
import { type Mark, MarkState, openMarks } from "./marks.js";
import { messageOf } from "./message.js";
import { announces, type Notice, noticeOf } from "./stages.js";
import type { NotifyMode, Pending, Send } from "./types.js";

export const WINDOW_MS = 60_000;
export const MAX_ATTEMPTS = 3;

// A task as the projection pass saw it.
export type Seen = {
	taskId: string;
	key: string;
	title: string;
	stage: string;
	// Whether the stage calls for a person under the task's pinned spec (StageRoles.attention, ADR 0048).
	attention: boolean;
	reason: string | null;
};

export type NotifierDeps = {
	db: Database.Database;
	send: Send;
	mode: () => Promise<NotifyMode>;
	now: () => number;
	warn: (message: string) => void;
	windowMs?: number;
};

const noticeFor = (seen: Seen) => noticeOf(seen.stage, seen.attention);

const entryOf = (seen: Seen, notice: Notice, mark: Mark): Pending => ({
	taskId: seen.taskId,
	key: seen.key,
	title: seen.title,
	stage: mark.stage,
	label: notice.label,
	waits: notice.waits,
	reason: mark.reason,
	enteredAt: mark.enteredAt,
});

// Announces a task's entry into a stage that needs a person: once per entry (the mark outlives a restart),
// batched over a window into one summary, and a failed send is logged and never reaches the task (ADR 0045).
export const createNotifier = (deps: NotifierDeps) => {
	const marks = openMarks(deps.db);
	const windowMs = deps.windowMs ?? WINDOW_MS;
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

		try {
			await deps.send(
				messageOf(
					live.map((entry) => entryOf(entry.seen, entry.notice, entry.mark)),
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
		},
	};
};

export type Notifier = ReturnType<typeof createNotifier>;
