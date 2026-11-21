import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import { isClamped } from "../../../src/ui/index.js";
import type { TooltipState } from "./use-tooltip.js";

const CONTROL = "button, a, [tabindex]";

// Whether the line under `ref` is cut now: measured after layout and again on every resize.
export const useClamped = (
	ref: RefObject<HTMLElement | null>,
	text: string,
	full: string | undefined,
) => {
	const [clamped, setClamped] = useState(false);

	useLayoutEffect(() => {
		const element = ref.current;
		const view = element?.ownerDocument.defaultView;

		if (!element || !view) {
			return;
		}

		const measure = () => setClamped(isClamped(element, text, full));
		const observer = new view.ResizeObserver(measure);

		measure();
		observer.observe(element);

		return () => observer.disconnect();
	}, [ref, text, full]);

	return clamped;
};

// The focusable control a line sits in (a row's button); its focus opens the line's tooltip.
export const useControlFocus = (
	ref: RefObject<HTMLElement | null>,
	on: boolean,
	tip: TooltipState,
) => {
	useEffect(() => {
		const control = on ? ref.current?.closest<HTMLElement>(CONTROL) : null;

		if (!control) {
			return;
		}

		control.addEventListener("focus", tip.show);
		control.addEventListener("blur", tip.hide);

		return () => {
			control.removeEventListener("focus", tip.show);
			control.removeEventListener("blur", tip.hide);
		};
	}, [ref, on, tip.show, tip.hide]);
};

export const controlOf = (element: HTMLElement | null) =>
	element?.closest<HTMLElement>(CONTROL) ?? element;
