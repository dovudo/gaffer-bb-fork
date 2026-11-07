import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { flipDeltas, type Point } from "../../../src/ui/index.js";
import { measure, slide } from "./measure.js";

// FLIP for board cards: cards (marked data-key) that moved slide from their old place to
// the new one. `layout` names where every card sits; cards are measured only when it changes.
export const useFlip = (
	container: RefObject<HTMLElement | null>,
	layout: string,
) => {
	const rects = useRef(new Map<string, Point>());

	// biome-ignore lint/correctness/useExhaustiveDependencies: layout is the trigger
	useLayoutEffect(() => {
		const root = container.current;

		if (root === null) {
			return;
		}

		const next = measure(root);

		if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			for (const [key, delta] of flipDeltas(rects.current, next)) {
				slide(root, key, delta);
			}
		}

		rects.current = next;
	}, [container, layout]);

	// Scrolling moves cards without a render; keep the snapshot current so it is not mistaken for a move.
	useEffect(() => {
		const root = container.current;

		if (root === null) {
			return;
		}

		const onScroll = () => {
			rects.current = measure(root);
		};

		root.addEventListener("scroll", onScroll, { capture: true, passive: true });

		return () =>
			root.removeEventListener("scroll", onScroll, { capture: true });
	}, [container]);
};
