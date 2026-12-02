import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { hasStage } from "../spec/index.js";
import { pinnedOf } from "./internal.js";
import type { PinnedSpecs } from "./types.js";

// The engine's internal `machineResume` effect (ADR 0087): a task an older Gaffer parked in needs_human on a lost
// link goes back to the stage that lost it (data.machineWait.resumeTo), with the wait kept so the stage's effect
// closes the outage when it gets through. A stage the pinned flow no longer has leaves the task where it is.
export const machineResumeEffect = (
	pinned: PinnedSpecs,
): Effect<BoardData> => ({
	run: async ({ task }) => {
		const wait = task.data.machineWait;
		const stage = wait?.resumeTo;

		if (!wait || !stage) {
			return {};
		}

		const { spec, version } = pinnedOf(pinned, task);

		if (!hasStage(spec, stage)) {
			const reason = `stage ${stage} is not in flow version ${version ?? "built-in"}`;

			return {
				data: (latest) => ({ ...latest, machineWait: null, reason }),
			};
		}

		return {
			data: (latest) => ({
				...latest,
				machineWait: { ...wait, resumeTo: null, visit: null },
				reason: null,
			}),
			goto: stage,
		};
	},
});
