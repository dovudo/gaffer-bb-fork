import { type BoardLayout, DragRule, Stage } from "../board/ui.js";
import { dragIn, isMachineIn, titleOf } from "./layout.js";
import { humanMoveIn } from "./layout-drop.js";
import { dropInstead } from "./layout-instead.js";
import { MERGING_REFUSAL } from "./stop.js";
import type { DropRow } from "./types-layout.js";

// Why a drop is refused, over a shownLayout result; the first rule that applies:
// - same stage, or a drop humanMoveIn accepts: null;
// - a Stop `from`: null, as for kanban building today;
// - a Locked `from`: MERGING_REFUSAL for the stage id merging, else `<from title> is driven by gaffer;
//   it cannot be moved.`;
// - target done: `Done is reached only by merging; gaffer moves the task there.`;
// - target needs_human: `Gaffer flags tasks that need a person; you cannot drop one here.`;
// - else `<target title> is driven by gaffer; <instead>` for a machine target, `<target title> does not
//   accept this task; <instead>` for a free one. <instead> names every rendered column that takes the
//   task (a drop column the kanban move reaches, or a target of the row's actions), joined ', ' with ' or ' before the
//   last (kanban: 'drop into Backlog, Todo or Canceled.'), or says no column accepts this task.
export const moveRefusalIn = (
	layout: BoardLayout,
	from: string,
	target: string,
	row: DropRow,
): string | null => {
	const drag = dragIn(layout, from);

	if (
		from === target ||
		humanMoveIn(layout, from, target, row) !== null ||
		drag === DragRule.Stop
	) {
		return null;
	}

	if (drag === DragRule.Locked) {
		return from === Stage.Merging
			? MERGING_REFUSAL
			: `${titleOf(layout, from)} is driven by gaffer; it cannot be moved.`;
	}

	if (target === Stage.Done) {
		return "Done is reached only by merging; gaffer moves the task there.";
	}

	if (target === Stage.NeedsHuman) {
		return "Gaffer flags tasks that need a person; you cannot drop one here.";
	}

	const why = isMachineIn(layout, target)
		? "is driven by gaffer"
		: "does not accept this task";

	return `${titleOf(layout, target)} ${why}; ${dropInstead(layout, from, row)}`;
};
