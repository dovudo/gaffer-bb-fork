import { ActionKind, actionKind } from "../engine/index.js";
import { Tone } from "../flow/index.js";
import {
	actionTarget,
	columnRules,
	type FlowSpec,
	KANBAN_SPEC,
	specActions,
} from "../spec/index.js";
import type {
	BoardLayout,
	LayoutAction,
	LayoutColumn,
} from "./schema-layout.js";

const layoutColumn = (column: FlowSpec["columns"][number]): LayoutColumn => ({
	stage: column.stage,
	title: column.title,
	icon: column.icon,
	...columnRules(column),
});

// The spec's columns in board order with columnRules, plus the KANBAN_SPEC columns it lacks as fallback.
export const layoutOf = (spec: FlowSpec): BoardLayout => {
	const stages = new Set(spec.columns.map((column) => column.stage));

	return {
		columns: spec.columns.map(layoutColumn),
		fallback: KANBAN_SPEC.columns
			.filter((column) => !stages.has(column.stage))
			.map(layoutColumn),
	};
};

// The stage's actions (specActions) with builtIn, needsComment (actionKind), relabeled and retoned
// against KANBAN_SPEC, and `target` = actionTarget for builtIn=false actions only.
export const layoutActions = (
	spec: FlowSpec,
	stageId: string,
): LayoutAction[] => {
	return specActions(spec, stageId).map((action) => {
		const kind = actionKind(spec, stageId, action.effect);
		const builtIn = kind === ActionKind.BuiltIn;
		const original = Object.hasOwn(KANBAN_SPEC.effects, action.effect)
			? KANBAN_SPEC.effects[action.effect]
			: undefined;
		const target = builtIn ? undefined : actionTarget(spec, action.effect);

		return {
			...action,
			builtIn,
			needsComment: kind === ActionKind.NeedsComment,
			relabeled: original !== undefined && original.label !== action.label,
			retoned:
				original !== undefined &&
				(original.tone ?? Tone.Secondary) !== action.tone,
			...(target === undefined ? {} : { target }),
		};
	});
};
