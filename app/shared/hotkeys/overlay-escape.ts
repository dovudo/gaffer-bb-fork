import { useEffect } from "react";
import { claimsEscape } from "../../../src/ui/index.js";
import { useLatestRef } from "../use-latest-ref.js";

// The open overlays, newest last: Esc closes only the newest, so a confirmation inside a menu closes alone.
const open: symbol[] = [];

// While `isOpen`, Esc closes the overlay and only it. The listener runs on window in the
// capture phase and stops the event there, so the page's Esc does not close the detail
// panel as well.
export const useOverlayEscape = (isOpen: boolean, close: () => void) => {
	const latest = useLatestRef(close);

	useEffect(() => {
		if (!isOpen) {
			return;
		}

		const self = Symbol("overlay");

		open.push(self);

		const onKey = (event: KeyboardEvent) => {
			if (claimsEscape(event) && open.at(-1) === self) {
				event.stopPropagation();
				latest.current();
			}
		};

		window.addEventListener("keydown", onKey, { capture: true });

		return () => {
			open.splice(open.indexOf(self), 1);
			window.removeEventListener("keydown", onKey, { capture: true });
		};
	}, [isOpen, latest]);
};
