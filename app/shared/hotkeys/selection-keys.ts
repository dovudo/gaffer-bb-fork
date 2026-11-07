import { useContext, useEffect } from "react";
import {
	isTyping,
	keyTarget,
	selectionKeyAction,
	targetElement,
} from "../../../src/ui/index.js";
import type { SelectionProps } from "../types/index.js";
import { useLatestRef } from "../use-latest-ref.js";
import { inPage, PageRootContext } from "./page-root.js";

// j/k move the selection through `keys`, Enter opens the selected one; only for keys meant
// for the page (PageRootContext).
export const useSelectionKeys = (
	keys: readonly string[],
	props: SelectionProps,
) => {
	const root = useContext(PageRootContext);
	const latest = useLatestRef({ keys, ...props });

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (!inPage(event, root.current)) {
				return;
			}

			const { keys, selected, onSelect, onOpen } = latest.current;
			const target = keyTarget(
				targetElement(event.target),
				isTyping(event.target),
			);
			const action = selectionKeyAction(event, target, keys, selected);

			if (action === null) {
				return;
			}

			event.preventDefault();

			if (action.kind === "open") {
				onOpen(action.key);
			} else {
				onSelect(action.key);
			}
		};

		window.addEventListener("keydown", onKey);

		return () => window.removeEventListener("keydown", onKey);
	}, [latest, root]);
};
