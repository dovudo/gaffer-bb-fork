import { useCallback, useState } from "react";
import type { Tracker } from "../../src/board/ui.js";
import type { Route, View } from "../../src/ui/index.js";
import type { SelectionProps } from "./types/index.js";
import { useLatestRef } from "./use-latest-ref.js";
import type { Go } from "./use-route/index.js";

// The side panel of one tracker's board: the routed task (the detail panel's key) and a
// thread shown over it. Opening a task closes the thread. The keyboard cursor only counts
// while the route it was set on is shown; otherwise the routed task is selected.
export const usePanelRoute = (
	route: Route,
	tracker: Tracker | null,
	view: View,
	go: Go,
) => {
	const { taskKey } = route;
	const [thread, setThread] = useState<string | null>(null);
	const [cursor, setCursor] = useState<{
		key: string;
		taskKey: string | null;
	} | null>(null);

	const openTask = (key: string | null) => {
		if (tracker === null) {
			return;
		}

		setThread(null);
		go(tracker.id, view, key);
	};

	// Stable, so memoised cards and rows are not re-rendered by an unrelated page render.
	const openLatest = useLatestRef(openTask);
	const onOpen = useCallback(
		(key: string) => openLatest.current(key),
		[openLatest],
	);
	const selection: SelectionProps = {
		selected:
			cursor !== null && cursor.taskKey === taskKey ? cursor.key : taskKey,
		onSelect: (key) => setCursor({ key, taskKey }),
		onOpen,
	};

	return {
		taskKey,
		thread,
		openThread: setThread,
		closeThread: () => setThread(null),
		openTask,
		selection,
		open: thread !== null || (taskKey !== null && tracker !== null),
	};
};
