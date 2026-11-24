import {
	type BoardLayout,
	ColumnRole,
	DragRule,
	type LayoutColumn,
} from "../board/ui.js";

// The layout the app renders over when `layout` fails; every row's column is then appended.
export const EMPTY_LAYOUT: BoardLayout = Object.freeze({
	columns: [],
	fallback: [],
});

// The column a row stage without one gets: its fallback entry, else the bare stage id, a person's stage
// (Attention) when a row there says so, a review (ADR 0082) when a row there carries its review actions, else Machine.
const roleOf = (
	stage: string,
	rows: readonly { stage: string; attention?: boolean; review?: unknown }[],
) => {
	const here = rows.filter((row) => row.stage === stage);

	if (here.some((row) => row.review !== undefined)) {
		return ColumnRole.Review;
	}

	return here.some((row) => row.attention === true)
		? ColumnRole.Attention
		: ColumnRole.Machine;
};

const appended = (
	layout: BoardLayout,
	stage: string,
	unknownDrag: DragRule,
	rows: readonly { stage: string; attention?: boolean; review?: unknown }[],
): LayoutColumn =>
	layout.fallback.find((column) => column.stage === stage) ?? {
		stage,
		title: stage,
		icon: "",
		drag: unknownDrag,
		drop: false,
		role: roleOf(stage, rows),
	};

// The layout the board and list render and drag over: `{ columns, fallback: [] }`, where columns are
// layout.columns plus one appended column per row stage they lack (in the order the rows first name
// them), the fallback entry, else { stage, title: stage id, icon: "", drag: unknownDrag, drop: false }.
// Fallback entries for stages no row has are dropped, so every rule in layout.ts and layout-refusal.ts
// sees only rendered columns: an older pin's custom stage (unknownDrag Free) and every column over
// EMPTY_LAYOUT (unknownDrag Locked) drag by the rule they render with.
export const shownLayout = (
	layout: BoardLayout,
	rows: readonly { stage: string; attention?: boolean; review?: unknown }[],
	unknownDrag: DragRule,
): BoardLayout => {
	const known = new Set(layout.columns.map((column) => column.stage));
	const missing = [...new Set(rows.map((row) => row.stage))].filter(
		(stage) => !known.has(stage),
	);

	return {
		columns: [
			...layout.columns,
			...missing.map((stage) => appended(layout, stage, unknownDrag, rows)),
		],
		fallback: [],
	};
};

const locked = (column: LayoutColumn): LayoutColumn => ({
	...column,
	drag: DragRule.Locked,
	drop: false,
});

// `layout` with every column and fallback entry Locked and not droppable: titles and icons stay, nothing
// moves.
export const lockedLayout = (layout: BoardLayout): BoardLayout => ({
	columns: layout.columns.map(locked),
	fallback: layout.fallback.map(locked),
});
