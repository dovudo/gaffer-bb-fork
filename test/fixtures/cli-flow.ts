import { BlockKind } from "../../src/blocks/index.js";
import { goto } from "../../src/spec/test-spec.js";
import type { FlowSpec } from "../../src/spec/types.js";
import { actionsPlus, kanban } from "./spec-helpers.js";

// KANBAN plus `security` (todo's `toSecurity` goto reaches it; it offers `toReview`, a goto, `redo`, a
// change request, and cancel) and `parked` (backlog's `toParked` reaches it; it lists no action).
export const CLI_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name: "cli",
		stages: {
			...spec.stages,
			backlog: { actions: actionsPlus(spec, "backlog", "toParked") },
			todo: { actions: actionsPlus(spec, "todo", "toSecurity") },
			security: { actions: ["toReview", "redo", "cancel"] },
			parked: { actions: [] },
		},
		effects: {
			...spec.effects,
			toSecurity: { ...goto("security"), label: "To security" },
			toReview: { ...goto("review"), label: "To review" },
			toParked: { ...goto("parked"), label: "Park" },
			redo: {
				block: BlockKind.Rework,
				params: { stage: "building" },
				label: "Redo",
			},
		},
		columns: [
			...spec.columns,
			{ stage: "security", title: "Security", icon: "shield" },
			{ stage: "parked", title: "Parked", icon: "pause" },
		],
	};
})();

// KANBAN whose `rework` goes back to todo: listed on review, but no longer the kanban move.
export const TODO_REWORK_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name: "todo-rework",
		effects: {
			...spec.effects,
			rework: {
				block: BlockKind.Rework,
				params: { stage: "todo" },
				label: "Request changes",
			},
		},
	};
})();
