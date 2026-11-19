import { BriefState, type TaskBrief } from "../store/index.js";
import { type Archived, archiveFinished, retire } from "./archive.js";
import { type BrieferDeps, startOne } from "./start.js";
import { newStop, type Seen, stopKey, unwanted } from "./trigger.js";
import { MAX_RUNNING } from "./types.js";
import { watchOne } from "./watch.js";

// How often a running briefer thread is read; the projection pass runs every second.
export const POLL_MS = 10_000;

const inState = (rows: TaskBrief[], state: BriefState) =>
	rows.filter((row) => row.state === state);

// The briefer around the projection pass (ADR 0069): `task` collects what the pass saw, `pass` queues a brief
// for each new stop under Needs you (a ready brief of the same stop under a new counter is carried over), gives up queued ones no longer wanted, watches the running ones and starts
// queued ones while fewer than MAX_RUNNING run. Starting does not hold the pass up.
export const createBriefer = (deps: BrieferDeps) => {
	let seen: Seen[] = [];
	const polled = new Map<string, number>();
	const archived: Archived = new Map();

	const openOf = () => {
		const open = new Map<string, number[]>();

		for (const question of deps.store.listOpenQuestions()) {
			open.set(question.taskId, [
				...(open.get(question.taskId) ?? []),
				question.id,
			]);
		}

		return open;
	};

	const queueNew = (current: Map<string, Seen>) => {
		const rows = new Map(
			deps.store.listBriefs().map((row) => [row.taskId, row]),
		);
		const open = openOf();

		for (const item of current.values()) {
			const row = rows.get(item.taskId);

			if (!newStop(item, row)) {
				continue;
			}

			const stop = stopKey(item, open.get(item.taskId) ?? []);

			// Same stop under a new counter (a flow migration): the ready brief is carried over, not written again.
			if (
				row?.state === BriefState.Ready &&
				row.stop === stop &&
				deps.store.carryBrief(item.taskId, row.counter, item.counter, stop)
			) {
				continue;
			}

			// The earlier stop's briefer is not needed any more.
			if (row?.state === BriefState.Running && row.threadId) {
				void retire(deps, row.threadId).catch(() => {});
			}

			deps.store.queueBrief(item.taskId, item.counter, stop);
		}
	};

	const watch = async () => {
		const now = deps.now();

		for (const row of inState(deps.store.listBriefs(), BriefState.Running)) {
			const key = `${row.taskId}:${row.counter}:${row.threadId ?? ""}`;

			if (now - (polled.get(key) ?? Number.NEGATIVE_INFINITY) >= POLL_MS) {
				polled.set(key, now);
				await watchOne(deps, row);
			}
		}
	};

	return {
		task: (item: Seen) => {
			seen.push(item);
		},
		pass: async () => {
			const current = new Map(seen.map((item) => [item.taskId, item]));

			seen = [];
			queueNew(current);

			for (const row of deps.store.listBriefs()) {
				if (unwanted(row, current.get(row.taskId))) {
					deps.store.failBrief(
						row.taskId,
						row.counter,
						"not needed: the stop moved on or Gaffer handles it by itself",
					);
				}
			}

			await watch();
			archiveFinished(deps, deps.store.listBriefs(), archived);

			const rows = deps.store.listBriefs();
			const free = MAX_RUNNING - inState(rows, BriefState.Running).length;

			for (const row of inState(rows, BriefState.Queued).slice(
				0,
				Math.max(0, free),
			)) {
				void startOne(deps, row);
			}
		},
	};
};

export type Briefer = ReturnType<typeof createBriefer>;
