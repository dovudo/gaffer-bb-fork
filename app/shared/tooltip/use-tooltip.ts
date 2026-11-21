import { useCallback, useEffect, useId, useRef, useState } from "react";
import { TOOLTIP_DELAY_MS } from "../../../src/ui/index.js";

// A tooltip's open state: it opens after a short delay (or at once for a focus that asks so), closes on leave,
// blur, scroll and Escape. Escape closes only the tooltip: the page keys do not see it.
export const useTooltip = () => {
	const [open, setOpen] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const id = useId();

	const cancel = useCallback(() => {
		if (timer.current !== null) {
			clearTimeout(timer.current);
			timer.current = null;
		}
	}, []);
	const show = useCallback(() => {
		cancel();
		timer.current = setTimeout(() => setOpen(true), TOOLTIP_DELAY_MS);
	}, [cancel]);
	const hide = useCallback(() => {
		cancel();
		setOpen(false);
	}, [cancel]);

	useEffect(() => cancel, [cancel]);
	useEffect(() => {
		if (!open) {
			return;
		}

		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				setOpen(false);
			}
		};
		const onScroll = () => setOpen(false);

		window.addEventListener("keydown", onKey, true);
		window.addEventListener("scroll", onScroll, true);

		return () => {
			window.removeEventListener("keydown", onKey, true);
			window.removeEventListener("scroll", onScroll, true);
		};
	}, [open]);

	return { open, show, hide, id };
};

export type TooltipState = ReturnType<typeof useTooltip>;

// The handlers that open and close the tooltip on the element it describes.
export const tooltipHandlers = (tip: TooltipState) => ({
	onMouseEnter: tip.show,
	onMouseLeave: tip.hide,
	onFocus: tip.show,
	onBlur: tip.hide,
	"aria-describedby": tip.open ? tip.id : undefined,
});
