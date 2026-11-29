import { useEffect } from "react";
import type { BoardLayout, BoardRow, Tracker } from "../../src/board/ui.js";
import {
	defaultView,
	focusGroups,
	focusWaiting,
	laneOfStage,
	type Route,
} from "../../src/ui/index.js";
import { readSnoozed } from "../focus/index.js";
import type { Go } from "../shared/index.js";

// A route without a view (the page opened bare, or a bare `task/<KEY>` link) goes to Focus while anything waits
// for the owner, else to Board, once the rows are read (ADR 0091). A routed view is never changed.
export const useDefaultView = (
	route: Route,
	tracker: Tracker | null,
	rows: readonly BoardRow[] | null,
	layout: BoardLayout | null,
	go: Go,
) => {
	const { view, taskKey } = route;

	useEffect(() => {
		if (view !== null || tracker === null || rows === null) {
			return;
		}

		const groups = focusGroups(rows, (row) =>
			layout ? laneOfStage(layout, row.stage) : undefined,
		);

		go(
			tracker.id,
			defaultView(focusWaiting(groups, readSnoozed())),
			taskKey,
			true,
		);
	}, [view, taskKey, tracker, rows, layout, go]);
};
