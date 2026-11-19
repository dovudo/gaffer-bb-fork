import {
	type BoardLayout,
	DragRule,
	isStageName,
	kanbanMove,
} from "../board/ui.js";
import { columnIn, dragIn } from "./layout.js";
import type { DropRow } from "./types-layout.js";

// Whether the server's move step 2 can run between two stages: both are kanban ids, the row's pin has
// the target, kanbanMove has an effect between them, and the pin does not hide it (removed or changed, ADR 0024), so a drop
// column never offers a move the server has no rule for. Under kanban nothing is hidden: today's drops.
const kanbanDrop = (from: string, target: string, row: DropRow) => {
	if (
		!isStageName(from) ||
		!isStageName(target) ||
		row.missingStages.includes(target)
	) {
		return false;
	}

	// The card's own drop column stays among the places the refusal names, as today.
	if (from === target) {
		return true;
	}

	const effect = kanbanMove(from, target);

	return effect !== null && !row.hiddenEffects.includes(effect);
};

// Whether `target` takes a drop from `from`, whatever `from`'s drag rule: the target of one of the dragged
// row's actions, or a drop column the kanban move reaches (ADR 0023); a drop column alone does not take a
// task from a custom stage.
export const acceptsDrop = (
	layout: BoardLayout,
	from: string,
	target: string,
	row: DropRow,
): boolean =>
	row.actions.some((action) => action.target === target) ||
	(columnIn(layout, target)?.drop === true && kanbanDrop(from, target, row));

// A person's drop: from a free (or stop) column into a column acceptsDrop allows; null when refused, and
// always for a mirrored Hermes task.
export const humanMoveIn = (
	layout: BoardLayout,
	from: string,
	target: string,
	row: DropRow,
): { stage: string } | null =>
	row.hermesCard !== true &&
	from !== target &&
	dragIn(layout, from) !== DragRule.Locked &&
	acceptsDrop(layout, from, target, row)
		? { stage: target }
		: null;
