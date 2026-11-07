import type { Point } from "../../../src/ui/index.js";

const FLIP_MS = 200;

// Card places relative to the container, so the page moving the whole board (a header that
// wraps) is not a card move.
export const measure = (container: HTMLElement) => {
	const origin = container.getBoundingClientRect();
	const rects = new Map<string, Point>();

	for (const node of container.querySelectorAll<HTMLElement>("[data-key]")) {
		const key = node.dataset.key;

		if (key !== undefined) {
			const { left, top } = node.getBoundingClientRect();

			rects.set(key, { x: left - origin.left, y: top - origin.top });
		}
	}

	return rects;
};

export const slide = (root: HTMLElement, key: string, delta: Point) => {
	root
		.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
		?.animate(
			[
				{ transform: `translate(${delta.x}px, ${delta.y}px)` },
				{ transform: "none" },
			],
			{ duration: FLIP_MS, easing: "ease-out" },
		);
};
