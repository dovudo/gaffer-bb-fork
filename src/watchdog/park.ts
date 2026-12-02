import { CHANGED_CHANNEL, type Engine } from "../engine/index.js";
import { CommentKind } from "../store/index.js";
import { InternalEffect } from "../versions/index.js";
import type { Stuck } from "./nudge.js";
import { parkReason } from "./text.js";

// Still stuck after the nudge: the task goes to needs_human through the internal `block` with a plain reason,
// once (ADR 0086). Re-read under the project key and fenced on the counter, so a move that came meanwhile is
// left alone. A running effect is not waited for: the core's call replaces it (startEffect cancels the
// workflow it stood on), which is the point for an effect that hangs. The push comes from the needs_human
// announce like any other stop. Returns whether the task was parked.
export const park = async (engine: Engine, stuck: Stuck): Promise<boolean> => {
	const { task, core, sign } = stuck;
	const reason = parkReason(
		sign.kind,
		core.stageName,
		core.effectName,
		stuck.silentMs,
	);

	return engine.versions.serialize(task.projectId, async () => {
		const fresh = await engine.core.getTask(core.id);

		if (
			!fresh ||
			fresh.stageName !== core.stageName ||
			fresh.counter !== core.counter
		) {
			return false;
		}

		await engine.core.update(core.id, (latest) => ({ ...latest, reason }));
		const answer = await engine.core.call(core.id, InternalEffect.Block, {
			expectedCounter: fresh.counter,
			requestId: `watchdog:${task.id}:${fresh.counter}`,
		});

		if (!answer.ok) {
			await engine.core.update(core.id, (latest) => ({
				...latest,
				reason: fresh.data.reason ?? null,
			}));

			return false;
		}

		engine.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: `Gaffer: ${reason}`,
		});
		engine.publish(CHANGED_CHANNEL, {});

		return true;
	});
};
