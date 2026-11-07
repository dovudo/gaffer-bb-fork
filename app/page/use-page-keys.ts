import { useRef } from "react";
import type { Tracker } from "../../src/board/ui.js";
import type { View } from "../../src/ui/index.js";
import { type Go, useHotkeys } from "../shared/index.js";
import { useFocusAfterClose } from "./use-focus-after-close.js";

// The page root and the filter box the page keys are scoped to; wires the page keys and the
// focus return after the panel closes.
export const usePageKeys = (
	tracker: Tracker | null,
	view: View,
	panel: {
		taskKey: string | null;
		thread: string | null;
		closeThread: () => void;
	},
	go: Go,
) => {
	const root = useRef<HTMLDivElement>(null);
	const search = useRef<HTMLInputElement>(null);
	const { taskKey } = panel;

	useFocusAfterClose(root, taskKey);
	useHotkeys({
		root,
		search,
		hasThread: panel.thread !== null,
		hasTask: taskKey !== null,
		hasTracker: tracker !== null,
		closeThread: panel.closeThread,
		closeTask: () => tracker && go(tracker.id, view, null),
		showView: (next) => tracker && go(tracker.id, next, taskKey),
	});

	return { root, search };
};
