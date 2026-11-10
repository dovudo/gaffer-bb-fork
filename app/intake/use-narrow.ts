import { type RefObject, useEffect, useState } from "react";

// Whether the element is narrower than `limit` px. The window answers to its own width (the work area beside a
// side panel), not the screen's, so it measures itself.
export const useNarrow = (
	ref: RefObject<HTMLElement | null>,
	limit: number,
): boolean => {
	const [narrow, setNarrow] = useState(false);

	useEffect(() => {
		const element = ref.current;

		if (!element) {
			return;
		}

		const measure = () => setNarrow(element.clientWidth < limit);
		const observer = new ResizeObserver(measure);

		measure();
		observer.observe(element);

		return () => observer.disconnect();
	}, [ref, limit]);

	return narrow;
};
