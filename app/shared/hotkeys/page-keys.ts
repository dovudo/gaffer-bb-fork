import { type RefObject, useEffect } from "react";
import { isTyping, pageKeyAction, type View } from "../../../src/ui/index.js";
import { useLatestRef } from "../use-latest-ref.js";
import { inPage } from "./page-root.js";

interface HotkeyOptions {
	root: RefObject<HTMLElement | null>;
	search: RefObject<HTMLInputElement | null>;
	hasThread: boolean;
	hasTask: boolean;
	hasTracker: boolean;
	closeThread: () => void;
	closeTask: () => void;
	showView: (view: View) => void;
}

// The page keys, for keys meant for the page under `root`; read at keydown time, so the
// handlers may change every render.
export const useHotkeys = (options: HotkeyOptions) => {
	const latest = useLatestRef(options);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			const current = latest.current;

			if (!inPage(event, current.root.current)) {
				return;
			}

			const action = pageKeyAction(event, {
				onSearch: event.target === current.search.current,
				typing: isTyping(event.target),
				hasThread: current.hasThread,
				hasTask: current.hasTask,
				hasTracker: current.hasTracker,
			});

			switch (action?.kind) {
				case "blurSearch":
					current.search.current?.blur();
					return;
				case "closeThread":
					current.closeThread();
					return;
				case "closeTask":
					current.closeTask();
					return;
				case "focusSearch":
					event.preventDefault();
					current.search.current?.focus();
					return;
				case "view":
					event.preventDefault();
					current.showView(action.view);
			}
		};

		window.addEventListener("keydown", onKey);

		return () => window.removeEventListener("keydown", onKey);
	}, [latest]);
};
