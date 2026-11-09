import {
	type BoardRow,
	Column,
	columnOfStageId,
	Priority,
	Stage,
} from "../../src/board/ui.js";

// A board row in `stage`, created at `createdAt`; its number orders ties, as newestFirst does.
export const boardRow = (
	key: string,
	stage: string,
	createdAt: number,
	number = createdAt,
): BoardRow => ({
	id: key,
	tracker: "p",
	key,
	number,
	title: key,
	description: "",
	status: Stage.Backlog,
	priority: Priority.None,
	labels: [],
	version: 1,
	blockedBy: [],
	createdAt,
	updatedAt: createdAt,
	column: columnOfStageId(stage) ?? Column.Backlog,
	stage,
	actions: [],
	hiddenEffects: [],
	missingStages: [],
	attention: false,
	ledger: null,
	stopping: false,
});
