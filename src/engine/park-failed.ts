import type { Task } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { CommentKind, type Task as StoredTask } from "../store/index.js";
import { InternalEffect } from "../versions/index.js";
import { CHANGED_CHANNEL } from "./call.js";
import { effectFailedReason, unparkedFailure } from "./failed.js";
import type { Engine } from "./types.js";

// An effect that threw leaves the task in its stage with `lastError` and the core never starts it again
// (ADR 0013): a stage without a way out would hold the card silently. The projection parks such a task for
// a person through the internal `block` effect, with the reason "Effect <name> crashed: <message>".
// Once per failure: the call is fenced on the counter the failure was seen at, and a parked task is
// in needs_human, which this skips; `lastError` stays and is not parked for again. Returns the task as it
// is now (parked, or as given).
export const parkFailed = async (
	engine: Engine,
	task: StoredTask,
	core: Task<BoardData>,
): Promise<Task<BoardData>> => {
	if (!unparkedFailure(engine.versions.pinned.ofTask(core), core)) {
		return core;
	}

	return engine.versions.serialize(task.projectId, async () => {
		const latest = await engine.core.getTask(core.id);
		const failure =
			latest && unparkedFailure(engine.versions.pinned.ofTask(latest), latest);

		if (!latest || !failure) {
			return latest ?? core;
		}

		const reason = effectFailedReason(failure);

		await engine.core.update(latest.id, (data) => ({
			...data,
			reason,
			effectError: failure,
		}));
		const answer = await engine.core.call(latest.id, InternalEffect.Block, {
			expectedCounter: latest.counter,
			requestId: `park:${task.id}:${latest.counter}`,
		});

		if (!answer.ok) {
			// Not parked after all: the next pass decides again, and no stale error stays in the data.
			await engine.core.update(latest.id, (data) => ({
				...data,
				reason: latest.data.reason ?? null,
				effectError: null,
			}));

			return latest;
		}

		engine.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Gaffer: ${reason}; the task is waiting for your decision`,
		});
		engine.publish(CHANGED_CHANNEL, {});

		return (await engine.core.getTask(latest.id)) ?? latest;
	});
};
