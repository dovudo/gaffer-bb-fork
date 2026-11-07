import { pinnedActions } from "../engine/index.js";
import type { EngineAction } from "../flow/index.js";
import { labelIn } from "../spec/index.js";
import type { Task } from "../store/index.js";
import { matchAllowed } from "./guard.js";
import { hiddenEffects } from "./hidden-effects.js";
import { pinnedStage } from "./pinned-stage.js";
import type { BoardPorts } from "./types.js";

// allowedEffect for a hard-coded control's RPC (ADR 0024). Refused when any effect the control runs is
// hidden: the server form of shows, and of showsStop for a stop choice (todo → stop, backlog → backlog,
// canceled → cancel). The first hidden effect, in the control's order, names the refusal:
// `<label> is a flow action here; use Flow actions` when pinnedActions lists it, else
// `<label> is not allowed in <stage>`. Then matchAllowed. Runs outside the project key (ADR 0019), so
// a migration landing before callEffect's submit can still run an effect it newly hides. Deletion's
// engine cancel (cancelUnlocked) keeps allowedEffect; its no-engine runEffect(cancel) passes here,
// where requireEngine throws first, as before.
export const allowedButton = async (
	ports: BoardPorts,
	task: Task,
	effects: readonly string[],
): Promise<EngineAction> => {
	const located = await pinnedStage(ports, task);
	const { pinned, stageId } = located;
	const hidden = hiddenEffects(pinned, stageId);
	const first = effects.find((effect) => hidden.includes(effect));

	if (first !== undefined) {
		const label = labelIn(pinned.spec, first);
		const listed = pinnedActions(pinned, stageId).some(
			(action) => action.effect === first,
		);

		throw new Error(
			listed
				? `Gaffer: ${label} is a flow action here; use Flow actions`
				: `Gaffer: ${label} is not allowed in ${stageId}`,
		);
	}

	return matchAllowed(located, effects);
};
