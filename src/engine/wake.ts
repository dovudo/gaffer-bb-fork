import type { Task } from "gaffer";
import { type BoardData, FLOW_NAME } from "../flow/index.js";
import { DEFAULT_MAX_ERRORS } from "../pr/index.js";
import { callUnlocked } from "./call.js";
import { parkUnchecked } from "./pr-watch-block.js";
import type { Engine } from "./types.js";
import { wakeActionOf } from "./wake-action.js";

// A failed wake is tried again no sooner than this, so a task is not parked by a few passes a second apart.
export const RETRY_MS = 30_000;
export const MAX_WAKE_ERRORS = DEFAULT_MAX_ERRORS;

// What the waker remembers between passes: failures in a row and when to try a failed task again. A restart
// forgets both; the wait itself lives in the task's data, so nothing is lost.
export type WakeState = {
	errors: Map<string, number>;
	retryAt: Map<string, number>;
};

export const wakeState = (): WakeState => ({
	errors: new Map(),
	retryAt: new Map(),
});

type Due = {
	taskId: string;
	key: string;
	projectId: string;
	core: Task<BoardData>;
	action: string;
};

// A wait whose time is unreadable or missing is over: a task must never sit in the stage for ever.
const isOver = (data: BoardData, now: number) => {
	const until = data.waitUntil ? Date.parse(data.waitUntil) : Number.NaN;

	return Number.isNaN(until) || until <= now;
};

// Tasks whose pinned stage has a wake action (by the spec, never by the stage's name) and whose wait is over.
const dueTasks = (engine: Engine, cores: Task<BoardData>[], now: number) =>
	cores.flatMap((core): Due[] => {
		const link = engine.store.findByCoreTask(core.id);
		const task = link && engine.store.getTaskById(link.taskId);
		const pinned = engine.versions.pinned.ofTask(core);
		const action = pinned.ok && wakeActionOf(pinned.spec, core.stageName);

		return core.flowName === FLOW_NAME &&
			task &&
			action &&
			isOver(core.data, now)
			? [
					{
						taskId: task.id,
						key: task.key,
						projectId: task.projectId,
						core,
						action,
					},
				]
			: [];
	});

// A person's click that came first, or a task that already left the stage, is not an error (the core's own
// reasons are `stale` and `not-allowed`, the engine's gate says "is not allowed in <stage>").
const benign = (reason: string) =>
	reason.includes("stale") ||
	reason.includes("not-allowed") ||
	reason.includes("is not allowed in");

// Under the project's key the task is read again: only a task still in the stage, idle, at the same counter and
// with its wait still over (a newer verdict may have replaced it) is woken, through the stage's own action.
// Returns the error, or null when it woke the task or there was nothing to do.
const wakeOne = (engine: Engine, item: Due, now: number) =>
	engine.versions.serialize(item.projectId, async () => {
		const core = await engine.core.getTask(item.core.id);

		if (
			!core ||
			core.stageName !== item.core.stageName ||
			core.effectName ||
			core.counter !== item.core.counter ||
			!isOver(core.data, now)
		) {
			return null;
		}

		const result = await callUnlocked(
			engine,
			item.taskId,
			item.action,
			core.counter,
		);

		return !result.ok && !benign(result.reason) ? result.reason : null;
	});

const fail = async (
	engine: Engine,
	state: WakeState,
	item: Due,
	now: number,
	error: string,
) => {
	const count = (state.errors.get(item.taskId) ?? 0) + 1;

	state.errors.set(item.taskId, count);
	state.retryAt.set(item.taskId, now + RETRY_MS);
	engine.onError(
		new Error(
			`wake ${item.key}: ${error} (${count} of ${MAX_WAKE_ERRORS} in a row)`,
		),
	);

	if (
		count >= MAX_WAKE_ERRORS &&
		(await parkUnchecked(
			engine,
			item.taskId,
			item.core,
			`cannot wake the task: ${error}`,
		))
	) {
		state.errors.delete(item.taskId);
		state.retryAt.delete(item.taskId);
	}
};

// One pass of the waker, run by the projection with the core tasks it just read (ADR 0053). A task that waits
// and whose time has passed is woken once: the wake moves it out of the waiting stage, so the next pass, or the
// next start of the plugin, finds nothing to do. No schedules of bb are used.
export const watchWakes = async (
	engine: Engine,
	state: WakeState,
	cores: Task<BoardData>[],
) => {
	const clock = engine.wake;

	if (!clock) {
		return;
	}

	const now = clock.now();
	const due = dueTasks(engine, cores, now);
	const ids = new Set(due.map((item) => item.taskId));

	for (const map of [state.errors, state.retryAt]) {
		for (const taskId of map.keys()) {
			if (!ids.has(taskId)) {
				map.delete(taskId);
			}
		}
	}

	for (const item of due) {
		if ((state.retryAt.get(item.taskId) ?? 0) > now) {
			continue;
		}

		try {
			const error = await wakeOne(engine, item, now);

			// A woken task is no longer due, so the next pass drops its error count with the others.
			if (error !== null) {
				await fail(engine, state, item, now, error);
			}
		} catch (error) {
			await fail(
				engine,
				state,
				item,
				now,
				error instanceof Error ? error.message : String(error),
			).catch(engine.onError);
		}
	}
};
