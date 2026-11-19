import { toast } from "sonner";
import { plainError } from "../../../src/ui/index.js";
import { markOwnAction } from "./own-actions.js";

export interface Undo {
	label: string;
	run: () => void;
}

// The one success toast of a person's action on `key`, with an Undo button when a cheap one exists.
export const notifyDone = (key: string, text: string, undo?: Undo) => {
	markOwnAction(key);
	toast.success(
		text,
		undo ? { action: { label: undo.label, onClick: undo.run } } : undefined,
	);
};

// A failure that has no control next to it to show under (an Undo from a toast).
export const notifyFailed = (message: string) => {
	toast.error(plainError(message));
};
