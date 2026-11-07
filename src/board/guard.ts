import { pinnedActions } from "../engine/index.js";
import type { EngineAction } from "../flow/index.js";
import { labelIn } from "../spec/index.js";
import type { Task } from "../store/index.js";
import { pinnedStage } from "./pinned-stage.js";
import type { BoardPorts, PinnedStage } from "./types.js";

export { requireEngine } from "./pinned-stage.js";

// The first of `effects` the `located` task's pinned stage lists, as its action { effect, label, tone };
// else throws `<labelIn labels joined ' or '> is not allowed in <stage>` over the pinned spec.
export const matchAllowed = (
	located: PinnedStage,
	effects: readonly string[],
): EngineAction => {
	const allowed = pinnedActions(located.pinned, located.stageId);
	const matched = effects
		.map((effect) => allowed.find((action) => action.effect === effect))
		.find((action) => action !== undefined);

	if (!matched) {
		const labels = effects.map((effect) =>
			labelIn(located.pinned.spec, effect),
		);

		throw new Error(
			`Gaffer: ${labels.join(" or ")} is not allowed in ${located.stageId}`,
		);
	}

	return matched;
};

// Throws unless the engine is up and the task's pinned stage allows one of the effects; nothing is
// written. An unreadable pin allows nothing and throws its reason (ADR 0024).
export const allowedEffect = async (
	ports: BoardPorts,
	task: Task,
	effects: readonly string[],
): Promise<EngineAction> =>
	matchAllowed(await pinnedStage(ports, task), effects);
