import { type RefObject, useEffect } from "react";

// Moves the focus to `target` when the confirmation opens and back to where it was when it closes, unless
// that control has left the page meanwhile.
export const useFocusReturn = (target: RefObject<HTMLElement | null>) => {
	useEffect(() => {
		const before = document.activeElement;

		target.current?.focus();

		return () => {
			if (before instanceof HTMLElement && before.isConnected) {
				before.focus();
			}
		};
	}, [target]);
};
