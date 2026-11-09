import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { hasStage } from "../spec/index.js";
import { pinnedOf } from "./internal.js";
import type { PinnedSpecs } from "./types.js";

// The engine's internal `budgetResume` effect: sends a task the budget stopped back to the stage it was in
// (ADR 0043). The new limit is already in data.tokenLimit. A stage the pinned flow no longer has leaves the
// task in needs_human with the reason.
export const budgetResumeEffect = (pinned: PinnedSpecs): Effect<BoardData> => ({
	run: async ({ task }) => {
		const stage = task.data.budgetStage;

		if (!stage) {
			return {};
		}

		const { spec, version } = pinnedOf(pinned, task);

		if (!hasStage(spec, stage)) {
			const reason = `stage ${stage} is not in flow version ${version ?? "built-in"}`;

			return { data: (latest) => ({ ...latest, reason }) };
		}

		return {
			data: (latest) => ({ ...latest, budgetStage: null, reason: null }),
			goto: stage,
		};
	},
});
