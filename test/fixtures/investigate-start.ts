import { BlockKind } from "../../src/blocks/index.js";
import type { FlowSpec } from "../../src/spec/index.js";
import { kanban } from "./spec-helpers.js";

// A KANBAN copy whose backlog `start` investigates instead of claiming: work outside the working stages.
export const INVESTIGATE_START_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name: "investigate-start",
		effects: {
			...spec.effects,
			start: { block: BlockKind.Investigate, params: {}, label: "Start" },
		},
	};
})();
