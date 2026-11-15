import type { KeyboardEvent } from "react";

// Enter sends, Shift+Enter adds a line. A key press that confirms an IME composition is not an Enter.
export const sendOnEnter =
	(send: () => void) => (event: KeyboardEvent<HTMLTextAreaElement>) => {
		if (
			event.key === "Enter" &&
			!event.shiftKey &&
			!event.nativeEvent.isComposing
		) {
			event.preventDefault();
			send();
		}
	};

// A text box with its Send button on the same row, the button level with the box's last line.
export const SEND_ROW = "flex items-end gap-2";
export const SEND_BOX =
	"min-h-[3rem] flex-1 resize-y rounded-md border border-border bg-background p-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
