import type { Task as CoreTask } from "gaffer";
import { startActionOf } from "../deps/index.js";
import type { BoardData } from "../flow/index.js";
import { goalHoldOf } from "../goal-budget/index.js";
import { type Entry, queued, queueVerdicts } from "../queue/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { CommentKind } from "../store/index.js";
import { callEffect } from "./call.js";
import { itemsOf } from "./queue-items.js";
import { stampQueued } from "./queue-stamp.js";
import {
	MAX_QUEUE_ERRORS,
	QUEUE_RETRY_MS,
	type QueueState,
} from "./queue-state.js";
import type { Engine } from "./types.js";

const say = (engine: Engine, taskId: string, body: string) =>
	engine.store.addComment({
		taskId,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body,
	});

// A person's click that came first, or a task that already left the stage, is not an error.
const benign = (reason: string) =>
	reason.includes("stale") ||
	reason.includes("not-allowed") ||
	reason.includes("is not allowed in");

// After the third failure in a row the task gets a comment and `queueError`, which keeps it in the queue and
// out of the engine's hands until a person presses Start (a goto clears it).
const fail = async (
	engine: Engine,
	state: QueueState,
	entry: Entry,
	coreId: string,
	now: number,
	error: string,
) => {
	const count = (state.errors.get(entry.taskId) ?? 0) + 1;

	state.errors.set(entry.taskId, count);
	state.retryAt.set(entry.taskId, now + QUEUE_RETRY_MS);
	engine.onError(
		new Error(
			`queue ${entry.key}: ${error} (${count} of ${MAX_QUEUE_ERRORS} in a row)`,
		),
	);

	if (count >= MAX_QUEUE_ERRORS) {
		state.errors.delete(entry.taskId);
		state.retryAt.delete(entry.taskId);
		await engine.core.update(coreId, (data) => ({
			...data,
			queueError: error,
		}));
		say(
			engine,
			entry.taskId,
			`Gaffer: could not start the task from the queue after ${MAX_QUEUE_ERRORS} tries (${error}); it stays in the queue, press Start to try again`,
		);
	}
};

const startOne = async (
	engine: Engine,
	state: QueueState,
	entry: Entry,
	core: CoreTask<BoardData>,
	now: number,
) => {
	const pinned = engine.versions.pinned.ofTask(core);
	const spec = pinned.ok ? pinned.spec : KANBAN_SPEC;
	const action = startActionOf(spec, core.stageName);

	if (!action || core.effectName) {
		return;
	}

	try {
		const result = await callEffect(engine, entry.taskId, action, core.counter);

		if (result.ok) {
			state.errors.delete(entry.taskId);
			state.retryAt.delete(entry.taskId);
			say(engine, entry.taskId, "Gaffer: started from the queue");
		} else if (!benign(result.reason)) {
			await fail(engine, state, entry, core.id, now, result.reason);
		}
	} catch (error) {
		await fail(
			engine,
			state,
			entry,
			core.id,
			now,
			error instanceof Error ? error.message : String(error),
		);
	}
};

// One pass of the queue, run by the projection after the dependency rules (ADR 0059): a task in the flow's
// queue stage starts through its own start action when the queue says so (free slots, no blockers, a ready
// project), in priority then arrival order. Level-triggered: it reads durable state, so a restart loses
// nothing and the start's counter fence makes a repeat do nothing.
export const watchQueue = async (
	engine: Engine,
	state: QueueState,
	cores: CoreTask<BoardData>[],
) => {
	const port = engine.queue;

	if (!port || !itemsOf(engine, cores).some(queued)) {
		return;
	}

	const now = port.now();

	for (const item of itemsOf(engine, cores).filter(queued)) {
		await stampQueued(engine, item, now).catch(engine.onError);
	}

	// Read again: the stamps, and whatever started meanwhile, count.
	const items = itemsOf(engine, await engine.core.listTasks());
	const { entries, verdicts } = await queueVerdicts(
		{
			store: engine.store,
			maxTotal: (await port.config()).maxTotal,
			goalHold: goalHoldOf(engine.store),
			...(port.health ? { health: port.health } : {}),
		},
		items,
	);
	const ids = new Set(entries.map((entry) => entry.taskId));

	for (const map of [state.errors, state.retryAt]) {
		for (const taskId of map.keys()) {
			if (!ids.has(taskId)) {
				map.delete(taskId);
			}
		}
	}

	for (const entry of entries) {
		const item = items.find((one) => one.task.id === entry.taskId);

		if (
			verdicts.get(entry.taskId)?.start &&
			item &&
			(state.retryAt.get(entry.taskId) ?? 0) <= now
		) {
			await startOne(engine, state, entry, item.core, now);
		}
	}
};
