import type Database from "better-sqlite3";
import { type Mark, MarkState, openMarks } from "./marks.js";
import { messageOf } from "./message.js";
import { knownNotifyStages, notifyStages, reasonedStage } from "./stages.js";
import type { NotifyMode, Pending, Send } from "./types.js";

export const WINDOW_MS = 60_000;
export const MAX_ATTEMPTS = 3;

// A task as the projection pass saw it.
export type Seen = {
	taskId: string;
	key: string;
	title: string;
	stage: string;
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

const entryOf = (seen: Seen, mark: Mark): Pending => ({
	taskId: seen.taskId,
	key: seen.key,
	title: seen.title,
	stage: mark.stage,
	reason: mark.reason,
	enteredAt: mark.enteredAt,
});

// Announces a task's entry into a stage that needs a person: once per entry (the mark outlives a restart),
// batched over a window into one summary, and a failed send is logged and never reaches the task (ADR 0045).
export const createNotifier = (deps: NotifierDeps) => {
	const marks = openMarks(deps.db);
	const windowMs = deps.windowMs ?? WINDOW_MS;
	let list: Seen[] = [];

	const record = (item: Seen, active: Set<string>) => {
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

		if (!knownNotifyStages().includes(item.stage)) {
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
			state: active.has(item.stage) ? MarkState.Pending : MarkState.Sent,
			reason: reasonedStage(item.stage) ? item.reason : null,
		});
	};

	const flush = async (seen: Seen[], active: Set<string>) => {
		const byTask = new Map(seen.map((item) => [item.taskId, item]));
		const live: { seen: Seen; mark: Mark }[] = [];

		for (const mark of marks.pending()) {
			const item = byTask.get(mark.taskId);

			if (item && item.stage === mark.stage && active.has(mark.stage)) {
				live.push({ seen: item, mark });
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
				messageOf(live.map((entry) => entryOf(entry.seen, entry.mark))),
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
				const known = knownNotifyStages();

				for (const item of seen) {
					marks.put({
						taskId: item.taskId,
						stage: item.stage,
						state: known.includes(item.stage) ? MarkState.Sent : MarkState.Idle,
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

			const active = new Set(notifyStages(mode));

			for (const item of seen) {
				record(item, active);
			}

			marks.forget(seen.map((item) => item.taskId));
			await flush(seen, active);
		},
	};
};

export type Notifier = ReturnType<typeof createNotifier>;
