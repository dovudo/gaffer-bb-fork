import { type RefObject, useEffect } from "react";
import { edgeScrollSpeed, type Pointer } from "../../src/ui/index.js";

// While a card is dragged (`active`), scrolls the board sideways once per frame when the pointer nears its
// left or right edge (edgeScrollSpeed). Stops when the drag leaves the window, drops, or ends.
export const useEdgeScroll = (
	container: RefObject<HTMLDivElement | null>,
	active: boolean,
) => {
	useEffect(() => {
		const element = container.current;

		if (!active || element === null) {
			return;
		}

		let pointer: Pointer | null = null;
		let frame = 0;
		const track = (event: DragEvent) => {
			pointer = { x: event.clientX, y: event.clientY };
		};
		const forget = () => {
			pointer = null;
		};
		const leave = (event: DragEvent) => {
			if (event.relatedTarget === null) {
				forget();
			}
		};
		const step = () => {
			const speed =
				pointer === null
					? 0
					: edgeScrollSpeed(pointer, element.getBoundingClientRect());

			if (speed !== 0) {
				element.scrollBy({ left: speed });
			}

			frame = requestAnimationFrame(step);
		};

		document.addEventListener("dragover", track);
		document.addEventListener("dragleave", leave);
		document.addEventListener("drop", forget);
		frame = requestAnimationFrame(step);

		return () => {
			cancelAnimationFrame(frame);
			document.removeEventListener("dragover", track);
			document.removeEventListener("dragleave", leave);
			document.removeEventListener("drop", forget);
		};
	}, [container, active]);
};
