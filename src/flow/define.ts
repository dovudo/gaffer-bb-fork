import type { Effect, Flow } from "gaffer";
import type { Core } from "../core/index.js";
import { refreshFlow, runThroughCurrent } from "./refresh.js";
import { FLOW_NAME } from "./types.js";
import type { BoardData } from "./types-data.js";

type Effects = Record<string, Effect<BoardData>>;

// The first call registers copies of `stages` and `effects`, which refreshFlow later changes in place;
// a later call (a plugin reload) keeps that definition and refreshes it with this load's rules and effects.
export const defineFlow = (
	core: Pick<Core, "flow">,
	stages: Flow<BoardData>["stages"],
	effects: Effects,
) => {
	const previous = globalThis.gafferBbFlow;

	if (previous) {
		refreshFlow(previous.definition, stages, effects);

		return previous.definition;
	}

	const definition = core.flow<BoardData>({
		name: FLOW_NAME,
		// Copies: the registered flow's run is rewritten, these stay this load's code.
		effects: Object.fromEntries(
			Object.entries(effects).map(([name, effect]) => [name, { ...effect }]),
		),
		stages: { ...stages },
	});

	globalThis.gafferBbFlow = { definition, effects };

	for (const [name, effect] of Object.entries(definition.effects)) {
		runThroughCurrent(name, effect);
	}

	return definition;
};
