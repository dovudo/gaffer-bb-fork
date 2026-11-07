import { type RefObject, useEffect } from "react";

// While `open`, a mouse press outside `root` calls `close`.
export const useOutsideClose = (
	open: boolean,
	root: RefObject<HTMLElement | null>,
	close: () => void,
) => {
	useEffect(() => {
		if (!open) {
			return;
		}

		const onDown = (event: MouseEvent) => {
			if (
				!(event.target instanceof Node) ||
				!root.current?.contains(event.target)
			) {
				close();
			}
		};

		document.addEventListener("mousedown", onDown);

		return () => document.removeEventListener("mousedown", onDown);
	}, [open, root, close]);
};
