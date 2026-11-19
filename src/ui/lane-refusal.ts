import { type BoardLayout, DragRule, Stage } from "../board/ui.js";
import { HERMES_MOVES } from "./hermes-moves.js";
import { laneMoveIn, takerCount } from "./lane-drop.js";
import { DRIVEN_BY_GAFFER, LaneId } from "./lane-table.js";
import { dragIn } from "./layout.js";
import { moveRefusalIn } from "./layout-refusal.js";
import type { LaneGroup } from "./types-lanes.js";
import type { DropRow } from "./types-layout.js";

const joined = (titles: string[]) =>
	titles.length < 2
		? titles.join("")
		: `${titles.slice(0, -1).join(", ")} or ${titles.at(-1)}`;

// Where the task may go instead: the titles of the lanes that take it, in lane order.
const instead = (
	layout: BoardLayout,
	groups: readonly LaneGroup[],
	from: string,
	row: DropRow,
) => {
	const titles = groups
		.filter((group) => laneMoveIn(layout, group, from, row) !== null)
		.map((group) => group.title);

	return titles.length > 0
		? `drop into ${joined(titles)}.`
		: "no column accepts this task.";
};

// Why a drop on a lane is refused, over a shownLayout result; null when it moves the task, the card's own
// lane, or a stop column (as moveRefusalIn). A mirrored Hermes task: HERMES_MOVES. A locked `from` keeps moveRefusalIn's text; several taker
// stages ask for the card's own buttons; no taker: the done and needs-human texts, else `<lane> is driven
// by gaffer` (a lane gaffer drives) or `does not accept this task`, each naming the lanes that take it.
export const laneRefusalIn = (
	layout: BoardLayout,
	groups: readonly LaneGroup[],
	group: LaneGroup,
	from: string,
	row: DropRow,
): string | null => {
	const first = group.columns[0]?.stage ?? from;
	const own = group.columns.some((column) => column.stage === from);

	if (own || laneMoveIn(layout, group, from, row) !== null) {
		return null;
	}

	if (row.hermesCard === true) {
		return HERMES_MOVES;
	}

	if (dragIn(layout, from) !== DragRule.Free) {
		return moveRefusalIn(layout, from, first, row);
	}

	if (takerCount(layout, group, from, row) > 1) {
		return `${group.title} holds several stages that take this task; use its buttons to pick one.`;
	}

	if (group.id === LaneId.Done) {
		return "Done is reached only by merging; gaffer moves the task there.";
	}

	if (group.columns.some((column) => column.stage === Stage.NeedsHuman)) {
		return "Gaffer flags tasks that need a person; you cannot drop one here.";
	}

	const why = DRIVEN_BY_GAFFER.has(group.id)
		? "is driven by gaffer"
		: "does not accept this task";

	return `${group.title} ${why}; ${instead(layout, groups, from, row)}`;
};
