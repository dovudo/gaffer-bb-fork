import { ColumnRole } from "../spec/index.js";
import type { BoardLayout, LayoutColumn } from "./schema-layout.js";

// `column` inserted after the nearest stage before it in `order` that `merged` has, else first.
const insertAfterKnown = (
	merged: LayoutColumn[],
	order: readonly LayoutColumn[],
	column: LayoutColumn,
) => {
	const before = order.slice(0, order.indexOf(column)).reverse();
	const anchor = before.find((item) =>
		merged.some((known) => known.stage === item.stage),
	);
	const at = anchor
		? merged.findIndex((known) => known.stage === anchor.stage) + 1
		: 0;

	merged.splice(at, 0, column);
};

const saysRole = (
	layouts: readonly BoardLayout[],
	stage: string,
	role: ColumnRole,
) =>
	layouts.some((layout) =>
		layout.columns.some(
			(other) => other.stage === stage && other.role === role,
		),
	);

// `columns` with a stage's role Attention when any layout's column of that stage says so: a stage that
// calls for a person in one project's flow is under "Needs you" on the board over all of them. Otherwise a stage
// that is a review in any flow is under Review (ADR 0082).
const withAttention = (
	columns: readonly LayoutColumn[],
	layouts: readonly BoardLayout[],
): LayoutColumn[] =>
	columns.map((column) => {
		if (saysRole(layouts, column.stage, ColumnRole.Attention)) {
			return { ...column, role: ColumnRole.Attention };
		}

		return saysRole(layouts, column.stage, ColumnRole.Review)
			? { ...column, role: ColumnRole.Review }
			: column;
	});

// One layout over several flows: the richest layout's columns in its order (the first on a tie), each
// stage the others add inserted after its nearest earlier known stage; fallback entries joined without
// repeats and without stages a column already has. A stage's role is Attention if any flow says so, else Review if
// any flow says so.
export const mergeLayouts = (layouts: readonly BoardLayout[]): BoardLayout => {
	const richest = layouts.reduce<BoardLayout | undefined>(
		(best, layout) =>
			best === undefined || layout.columns.length > best.columns.length
				? layout
				: best,
		undefined,
	);
	const merged = [...(richest?.columns ?? [])];

	for (const layout of layouts) {
		for (const column of layout.columns) {
			if (!merged.some((known) => known.stage === column.stage)) {
				insertAfterKnown(merged, layout.columns, column);
			}
		}
	}

	const fallback: LayoutColumn[] = [];

	for (const column of layouts.flatMap((layout) => layout.fallback)) {
		const seen = [...merged, ...fallback].some(
			(known) => known.stage === column.stage,
		);

		if (!seen) {
			fallback.push(column);
		}
	}

	return { columns: withAttention(merged, layouts), fallback };
};
