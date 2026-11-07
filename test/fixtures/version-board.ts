import { BlockKind } from "../../src/blocks/index.js";
import { Tone } from "../../src/flow/index.js";
import { goto } from "../../src/spec/test-spec.js";
import type { FlowSpec } from "../../src/spec/types.js";
import { actionsPlus, kanban, withSecurity } from "./spec-helpers.js";

// KANBAN plus a `security` stage that backlog's `toSecurity` (a goto) reaches; security offers `toBacklog`
// (a stopThen back to backlog), `redo` (a rework block, so it needs a change request) and cancel.
export const BOARD_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = withSecurity("board");

	return {
		...spec,
		stages: {
			...spec.stages,
			backlog: { actions: actionsPlus(spec, "backlog", "toSecurity") },
			security: { actions: ["toBacklog", "redo", "cancel"] },
		},
		effects: {
			...spec.effects,
			toSecurity: { ...goto("security"), label: "To security" },
			toBacklog: {
				block: BlockKind.StopThen,
				params: { stage: "backlog" },
				label: "Back to backlog",
			},
			redo: {
				block: BlockKind.Rework,
				params: { stage: "building" },
				label: "Redo",
			},
		},
	};
})();

// A KANBAN copy where `approve` reads "Ship it" and `cancel` is primary; their blocks are KANBAN's.
export const FACES_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();
	const { approve, cancel } = spec.effects;

	return {
		...spec,
		name: "faces",
		effects: {
			...spec.effects,
			...(approve ? { approve: { ...approve, label: "Ship it" } } : {}),
			...(cancel ? { cancel: { ...cancel, tone: Tone.Primary } } : {}),
		},
	};
})();
