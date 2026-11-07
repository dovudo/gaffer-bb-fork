import { useEffect } from "react";
import { claimsEscape } from "../../../src/ui/index.js";
import { useLatestRef } from "../use-latest-ref.js";

// While `open`, Esc closes the overlay and only it. The listener runs on window in the
// capture phase and stops the event there, so the page's Esc does not close the detail
// panel as well.
export const useOverlayEscape = (open: boolean, close: () => void) => {
	const latest = useLatestRef(close);

	useEffect(() => {
		if (!open) {
			return;
		}

		const onKey = (event: KeyboardEvent) => {
			if (claimsEscape(event)) {
				event.stopPropagation();
				latest.current();
			}
		};

		window.addEventListener("keydown", onKey, { capture: true });

		return () =>
			window.removeEventListener("keydown", onKey, { capture: true });
	}, [open, latest]);
};
