import { useEffect, useRef } from "react";
import {
	CARD_SELECTOR,
	focusFollowsSelection,
	targetElement,
} from "../../src/ui/index.js";

// Ref for a row or card: scrolls it into view when it becomes the selection, not on every
// render, and moves focus to its card body when another card had focus.
export const useScrollIfSelected = <Node extends HTMLElement = HTMLDivElement>(
	selected: boolean,
) => {
	const node = useRef<Node>(null);

	useEffect(() => {
		const element = node.current;

		if (!selected || element === null) {
			return;
		}

		element.scrollIntoView({ block: "nearest" });

		const card = element.querySelector<HTMLElement>(CARD_SELECTOR);

		if (focusFollowsSelection(targetElement(document.activeElement), card)) {
			card?.focus({ preventScroll: true });
		}
	}, [selected]);

	return node;
};
