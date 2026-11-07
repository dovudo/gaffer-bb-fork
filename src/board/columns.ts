import { StageName } from "../flow/index.js";
import type { Stage } from "../store/index.js";
import { COLUMN_OF_STAGE, Column } from "./column.js";

export { Column };

const STAGE_OF_COLUMN: Record<Column, StageName> = {
	[Column.Backlog]: StageName.Backlog,
	[Column.Todo]: StageName.Todo,
	[Column.Claiming]: StageName.Claiming,
	[Column.Building]: StageName.Building,
	[Column.Verifying]: StageName.Verifying,
	[Column.Review]: StageName.Review,
	[Column.Merging]: StageName.Merging,
	[Column.NeedsHuman]: StageName.NeedsHuman,
	[Column.Done]: StageName.Done,
	[Column.Canceled]: StageName.Canceled,
};

export const columnOfStage = (stage: Stage) => COLUMN_OF_STAGE[stage];

export const stageNameOf = (column: Column) => STAGE_OF_COLUMN[column];

// The stage a board move's `to` names: a Column value maps through stageNameOf, any other value is
// already a stage id (ADR 0023). Narrowed through Object.values(Column), no cast.
export const moveStageOf = (target: string): string => {
	const column = Object.values(Column).find((value) => value === target);

	return column === undefined ? target : stageNameOf(column);
};
