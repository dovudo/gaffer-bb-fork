import { type BoardLayout, DragRule, type LayoutColumn } from "../board/ui.js";

// Every rule takes a shownLayout result (layout-group.ts) and reads only layout.columns: appended columns
// are already there, and layout.fallback is never consulted, so a stage without a rendered column is
// neither a drop target nor draggable by a fallback rule.

// The stage's rendered column in layout.columns.
export const columnIn = (
	layout: BoardLayout,
	stage: string,
): LayoutColumn | undefined =>
	layout.columns.find((column) => column.stage === stage);

// The title of the stage's column in layout.columns, or the stage id when it has none.
export const titleOf = (layout: BoardLayout, stage: string): string =>
	columnIn(layout, stage)?.title ?? stage;

// The stage's drag rule; free for a stage without a rendered column.
export const dragIn = (layout: BoardLayout, stage: string): DragRule =>
	columnIn(layout, stage)?.drag ?? DragRule.Free;

// Gaffer drives the stage: its drag rule is not free.
export const isMachineIn = (layout: BoardLayout, stage: string): boolean =>
	dragIn(layout, stage) !== DragRule.Free;

export const canDragIn = (
	layout: BoardLayout,
	stage: string,
	options: { locked: boolean; stopping?: boolean },
): boolean =>
	!options.locked &&
	options.stopping !== true &&
	dragIn(layout, stage) !== DragRule.Locked;
