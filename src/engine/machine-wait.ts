import type { Task } from "gaffer";
import type { BoardData, MachineWait } from "../flow/index.js";
import { CommentKind, type Task as StoredTask } from "../store/index.js";
import { InternalEffect } from "../versions/index.js";
import { machineName, stillWaiting } from "./machine-check.js";
import { machineLostText } from "./machine-text.js";
import type { Engine } from "./types.js";

// The one comment that opens an outage, once: `told` is written first under the project's key.
export const tell = (
	engine: Engine,
	task: StoredTask,
	core: Task<BoardData>,
	wait: MachineWait,
	limitMs: number,
) =>
	engine.versions.serialize(task.projectId, async () => {
		const fresh = await stillWaiting(engine, core, wait);

		if (!fresh || fresh.data.machineWait?.told) {
			return;
		}

		await engine.core.update(fresh.id, (data) => ({
			...data,
			...(data.machineWait
				? { machineWait: { ...data.machineWait, told: true } }
				: {}),
		}));
		engine.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: machineLostText(
				await machineName(engine, wait.hostId),
				wait,
				limitMs,
			),
		});
	});

// Runs the stage again (`enter`), or sends an older park back to its stage (`machineResume`): a new launch with
// fresh durable steps, fenced on the counter, so a second pass or a restart starts nothing twice.
export const resume = (
	engine: Engine,
	task: StoredTask,
	core: Task<BoardData>,
	wait: MachineWait,
) =>
	engine.versions.serialize(task.projectId, async () => {
		const fresh = await stillWaiting(engine, core, wait);

		if (!fresh) {
			return;
		}

		await engine.core.call(
			fresh.id,
			wait.resumeTo ? InternalEffect.MachineResume : InternalEffect.Enter,
			{
				expectedCounter: fresh.counter,
				requestId: `machine:${task.id}:${fresh.counter}`,
			},
		);
	});
