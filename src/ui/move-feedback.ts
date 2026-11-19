import { type BoardLayout, ColumnRole, DragRule } from "../board/ui.js";
import type { ConfirmCopy } from "./confirm-copy.js";
import { columnIn, dragIn, titleOf } from "./layout.js";

const cancels = (layout: BoardLayout, stage: string) =>
	stage === "canceled" ||
	columnIn(layout, stage)?.role === ColumnRole.TerminalCanceled;

// What a person's move asks first, or null when it runs at once: a move into a cancel column, and a move that
// stops the agent's running work (a card dragged out of a stop column).
export const moveConfirm = (
	layout: BoardLayout,
	key: string,
	from: string,
	to: string,
): ConfirmCopy | null => {
	const stops = dragIn(layout, from) === DragRule.Stop;

	if (cancels(layout, to)) {
		return {
			sentence: stops
				? `The agent stops and ${key} is cancelled. Uncommitted work is lost; you can reopen the task later.`
				: `${key} is cancelled. You can reopen it later.`,
			confirm: "Cancel task",
			dismiss: "Keep task",
			destructive: true,
		};
	}

	if (stops) {
		return {
			sentence: `The agent stops and its uncommitted work is lost; the branch is kept. ${key} moves to ${titleOf(layout, to)}.`,
			confirm: `Stop and move to ${titleOf(layout, to)}`,
			dismiss: "Cancel",
			destructive: true,
		};
	}

	return null;
};

// The stage the move's Undo sends the task back to: only between columns a person moves freely (the old
// one takes drops, the new one is not driven by gaffer), so the undo is the same plain move; null otherwise.
export const moveUndo = (
	layout: BoardLayout,
	from: string,
	to: string,
): string | null =>
	from !== to &&
	columnIn(layout, from)?.drop === true &&
	dragIn(layout, to) === DragRule.Free
		? from
		: null;
