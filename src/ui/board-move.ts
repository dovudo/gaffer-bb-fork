import { type Column, columnOfStageId } from "../board/ui.js";

interface MovableRow {
	key: string;
	stage: string;
	column: Column;
	version: number;
}

// Sets the row's stage to the target stage id and its column to columnOfStageId(target) ?? row.column.
export const applyMove = <Row extends MovableRow>(
	rows: readonly Row[],
	key: string,
	target: string,
): Row[] =>
	rows.map((row) =>
		row.key === key
			? { ...row, stage: target, column: columnOfStageId(target) ?? row.column }
			: row,
	);

export const rollbackMove = <Row extends MovableRow>(
	current: Row[],
	key: string,
	before: Row,
) => {
	const row = current.find((candidate) => candidate.key === key);

	if (!row || row.version !== before.version || row.stage === before.stage) {
		return current;
	}

	return current.map((candidate) => (candidate === row ? before : candidate));
};
