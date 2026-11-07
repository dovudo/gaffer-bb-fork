import { BlockKind } from "../../src/blocks/index.js";
import { goto } from "../../src/spec/test-spec.js";
import type { FlowSpec, SpecEffect } from "../../src/spec/types.js";
import { actionsPlus, kanban } from "./spec-helpers.js";

// Every effect a hard-coded control or stop choice runs.
const CONTROL_EFFECTS = [
	"approve",
	"retry",
	"rebuild",
	"investigate",
	"markMerged",
	"revert",
	"cancel",
	"adopt",
	"stop",
	"backlog",
	"rework",
];

// A KANBAN copy with a `triage` stage that lists every control effect as a spec action.
export const CONTROLS_SPEC: FlowSpec = ((): FlowSpec => {
	const spec = kanban();

	return {
		...spec,
		name: "controls",
		stages: { ...spec.stages, triage: { actions: [...CONTROL_EFFECTS] } },
		columns: [
			...spec.columns,
			{ stage: "triage", title: "Triage", icon: "shield" },
		],
	};
})();

// A KANBAN copy whose `stageId` also lists `effect`, redefined as `redefined` when given.
export const listedOn = (
	stageId: string,
	effect: string,
	redefined?: SpecEffect,
): FlowSpec => {
	const spec = kanban();
	const effects = redefined
		? { ...spec.effects, [effect]: redefined }
		: spec.effects;
	const actions = actionsPlus(spec, stageId, effect);

	return {
		...spec,
		name: `${effect}-on-${stageId}`,
		stages: {
			...spec.stages,
			[stageId]: { actions: [...new Set(actions)] },
		},
		effects,
	};
};

// A change request (rework block) back to building, and a plain goto back to todo.
export const SEND_BACK: SpecEffect = {
	block: BlockKind.Rework,
	params: { stage: "building" },
	label: "Send back",
};
export const BOUNCE: SpecEffect = { ...goto("todo"), label: "Bounce" };
