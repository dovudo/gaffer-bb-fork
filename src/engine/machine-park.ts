import type { Task } from "gaffer";
import type { BoardData, MachineWait } from "../flow/index.js";
import { CommentKind, type Task as StoredTask } from "../store/index.js";
import { InternalEffect } from "../versions/index.js";
import { machineName, stillWaiting } from "./machine-check.js";
import { machineGoneReason } from "./machine-text.js";
import type { Engine } from "./types.js";

// A long outage (ADR 0087): the task goes to needs_human once, with a plain reason, through the internal `block`
// effect fenced on the counter (as parkFailed does). The wait is cleared, so nothing retries it again.
export const parkGone = (
	engine: Engine,
	task: StoredTask,
	core: Task<BoardData>,
	wait: MachineWait,
	now: number,
) =>
	engine.versions.serialize(task.projectId, async () => {
		const fresh = await stillWaiting(engine, core, wait);

		if (!fresh) {
			return;
		}

		const reason = machineGoneReason(
			await machineName(engine, wait.hostId),
			wait,
			now,
		);

		await engine.core.update(fresh.id, (data) => ({
			...data,
			reason,
			machineWait: null,
		}));
		const answer = await engine.core.call(fresh.id, InternalEffect.Block, {
			expectedCounter: fresh.counter,
			requestId: `machine-park:${task.id}:${fresh.counter}`,
		});

		if (!answer.ok) {
			// Not parked after all: the wait stays as it was and the next pass decides again.
			await engine.core.update(fresh.id, (data) => ({
				...data,
				reason: fresh.data.reason ?? null,
				machineWait: fresh.data.machineWait ?? null,
			}));

			return;
		}

		engine.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Gaffer: ${reason}`,
		});
	});
