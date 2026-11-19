import { EffectName } from "../flow/index.js";
import { written } from "./action-helpers.js";
import { rebuildRefusal } from "./budget-guard.js";
import { BUTTON_EFFECTS, ButtonId } from "./button-effects.js";
import { allowedButton } from "./button-guard.js";
import { addUserComment } from "./comment.js";
import { detailByKey, requireTaskByKey } from "./detail.js";
import { runEffect, runFirstAllowed } from "./effect-run.js";
import type {
	RequestChangesInput,
	StopInput,
	VersionInput,
} from "./input-types.js";
import type { WriteResult } from "./schema-detail.js";
import { STOP_EFFECTS } from "./stop-effects.js";
import type { BoardPorts } from "./types.js";

// Actions on a task being built or reviewed.
export const buildActions = (ports: BoardPorts) => ({
	requestChanges: async (input: RequestChangesInput) => {
		const task = requireTaskByKey(ports, input.key);
		const effects = BUTTON_EFFECTS[ButtonId.RequestChanges];
		await allowedButton(ports, task, effects);
		// Rework reads the newest user comment as the change request.
		await addUserComment(ports, task, input.comment, false);
		await runEffect(ports, task, effects[0]);

		return detailByKey(ports, input.key);
	},
	rebuild: async (input: VersionInput) => {
		const task = requireTaskByKey(ports, input.key);
		const refusal = await rebuildRefusal(ports, task.id, task.projectId);

		if (refusal) {
			throw new Error(refusal);
		}

		return written(ports, input.key, EffectName.Rebuild);
	},
	resolveConflicts: (input: VersionInput) =>
		written(
			ports,
			input.key,
			BUTTON_EFFECTS[ButtonId.ResolveConflicts][0],
			"Resolve conflicts",
		),
	stop: (input: StopInput) =>
		written(ports, input.key, STOP_EFFECTS[input.to ?? "todo"]),
	cancel: (input: VersionInput) =>
		written(ports, input.key, BUTTON_EFFECTS[ButtonId.Cancel][0]),
	// The Retry button's RPC (ADR 0025).
	retry: (input: VersionInput) =>
		written(ports, input.key, BUTTON_EFFECTS[ButtonId.Retry][0]),
	release: async (input: VersionInput): Promise<WriteResult> => {
		const task = requireTaskByKey(ports, input.key);
		await runFirstAllowed(ports, task, BUTTON_EFFECTS[ButtonId.Release]);

		return { ok: true, detail: await detailByKey(ports, input.key) };
	},
});
