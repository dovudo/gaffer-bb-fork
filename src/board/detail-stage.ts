import { pinResolver, taskPinned } from "../engine/index.js";
import {
	columnRules,
	type FlowSpec,
	KANBAN_SPEC,
	rolesUnder,
} from "../spec/index.js";
import type { Task } from "../store/index.js";
import type { Pinned } from "../versions/index.js";
import { type CoreTask, stageIdFor } from "./engine-tasks.js";
import { hiddenEffects } from "./hidden-effects.js";
import { layoutActions } from "./layout.js";
import { missingStages } from "./missing-stages.js";
import type { DetailStageFields, RowStageFields } from "./schema-stage.js";
import type { BoardPorts } from "./types.js";

const columnOf = (spec: FlowSpec, stageId: string) =>
	spec.columns.find((column) => column.stage === stageId);

// A row's stage fields from its pin; an unreadable pin gives no actions and hides every kanban effect.
export const rowStageOf = (
	pinned: Pinned,
	stageId: string,
): RowStageFields => ({
	stage: stageId,
	actions: pinned.ok ? layoutActions(pinned.spec, stageId) : [],
	hiddenEffects: hiddenEffects(pinned, stageId),
	missingStages: missingStages(pinned),
	attention: rolesUnder(pinned, stageId).attention,
});

// The detail's stage fields: the pinned column's title, icon and drag rule, else the KANBAN_SPEC column's,
// else the stage id, '' and columnRules({ stage }).drag.
export const detailStageOf = (
	pinned: Pinned,
	stageId: string,
): DetailStageFields => {
	const column =
		(pinned.ok ? columnOf(pinned.spec, stageId) : undefined) ??
		columnOf(KANBAN_SPEC, stageId);
	const row = rowStageOf(pinned, stageId);

	return {
		stage: row.stage,
		stageTitle: column?.title ?? stageId,
		stageIcon: column?.icon ?? "",
		stageDrag: columnRules(column ?? { stage: stageId }).drag,
		actions: row.actions,
		hiddenEffects: row.hiddenEffects,
	};
};

// detailStageOf at the task's raw stage id, under its pin (taskPinned).
export const taskStageFields = (
	ports: BoardPorts,
	task: Task,
	core: CoreTask | undefined,
): DetailStageFields => {
	const resolver = pinResolver(ports.store, ports.engine());

	return detailStageOf(
		taskPinned(ports.store, resolver, task, core),
		stageIdFor(task, core),
	);
};
