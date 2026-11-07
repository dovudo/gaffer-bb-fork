import { type RefObject, useEffect, useRef } from "react";
import { focusAfterClose } from "../../src/ui/index.js";

// Closing the panel unmounts what had focus; the closed task's card takes it back.
export const useFocusAfterClose = (
	root: RefObject<HTMLElement | null>,
	taskKey: string | null,
) => {
	const shownTask = useRef<string | null>(null);

	useEffect(() => {
		const active = document.activeElement;
		const key = focusAfterClose(
			shownTask.current,
			taskKey,
			active === null || active === document.body,
		);

		shownTask.current = taskKey;

		if (key !== null) {
			root.current
				?.querySelector<HTMLElement>(`[data-card="${CSS.escape(key)}"]`)
				?.focus({ preventScroll: true });
		}
	}, [root, taskKey]);
};
