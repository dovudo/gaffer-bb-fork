import { Stage } from "../store/types.js";

export enum Column {
	Backlog = "backlog",
	Todo = "todo",
	Claiming = "claiming",
	Building = "building",
	Verifying = "verifying",
	Review = "review",
	Merging = "merging",
	NeedsHuman = "needsHuman",
	Done = "done",
	Canceled = "canceled",
}

// The single stage → column table; browser-safe, store/types.js has only `import type` lines (ADR 0022).
export const COLUMN_OF_STAGE: Record<Stage, Column> = {
	[Stage.Backlog]: Column.Backlog,
	[Stage.Todo]: Column.Todo,
	[Stage.Claiming]: Column.Claiming,
	[Stage.Building]: Column.Building,
	[Stage.Verifying]: Column.Verifying,
	[Stage.Review]: Column.Review,
	[Stage.Merging]: Column.Merging,
	[Stage.NeedsHuman]: Column.NeedsHuman,
	[Stage.Done]: Column.Done,
	[Stage.Canceled]: Column.Canceled,
};

// The kanban column of a stage id, narrowed through Object.values(Stage); undefined for a custom stage.
export const columnOfStageId = (stageId: string): Column | undefined => {
	const stage = Object.values(Stage).find((value) => value === stageId);

	return stage === undefined ? undefined : COLUMN_OF_STAGE[stage];
};
