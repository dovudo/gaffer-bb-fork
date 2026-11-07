import type { KeyboardEvent as ReactKeyboardEvent } from "react";

// Enter or Space on a focused card or row opens it; keys aimed at a button inside it stay with that button.
export const activateOnKey =
	(open: () => void) => (event: ReactKeyboardEvent<HTMLElement>) => {
		if (
			event.target !== event.currentTarget ||
			(event.key !== "Enter" && event.key !== " ")
		) {
			return;
		}

		// Marks the key handled, so the window Enter shortcut does not open the selection as well.
		event.preventDefault();
		open();
	};
