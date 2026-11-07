import { EffectName } from "../flow/index.js";
import { withDetail, written } from "./action-helpers.js";
import { requireTaskByKey } from "./detail.js";
import type { KeyInput, MarkMergedInput, RevertInput } from "./input-types.js";
import { investigate } from "./investigate.js";
import type { BoardPorts } from "./types.js";

// Actions on a task that is merged, stuck or waiting for approval.
export const closeActions = (ports: BoardPorts) => ({
	approve: (input: KeyInput) =>
		withDetail(ports, input.key, EffectName.Approve),
	markMerged: (input: MarkMergedInput) =>
		written(ports, input.key, EffectName.MarkMerged),
	adopt: (input: KeyInput) => withDetail(ports, input.key, EffectName.Adopt),
	revert: async (input: RevertInput) => {
		if (input.cancel) {
			throw new Error("Gaffer: a revert cannot be canceled here");
		}

		return withDetail(ports, input.key, EffectName.Revert);
	},
	investigate: async (input: KeyInput) =>
		investigate(ports, requireTaskByKey(ports, input.key)),
});
