import type { BoardLayout } from "../../src/board/ui.js";
import {
	movedBackToast,
	moveToast,
	moveUndo,
	titleOf,
} from "../../src/ui/index.js";
import { notifyDone, notifyFailed } from "./notify/index.js";
import type { MoveTask } from "./types/index.js";

// Runs a person's move from `from` to `to`; once the server takes it, one toast names the new column and,
// between columns a person moves freely (moveUndo), offers Undo. Returns the refusal, or null.
export const moveWithToast = async (
	move: MoveTask,
	layout: BoardLayout,
	key: string,
	from: string,
	to: string,
): Promise<string | null> => {
	const refused = await move(key, to);

	if (refused !== null) {
		return refused;
	}

	const back = moveUndo(layout, from, to);
	const undo = async (stage: string) => {
		const again = await move(key, stage);

		if (again === null) {
			notifyDone(key, movedBackToast(key, titleOf(layout, stage)));
		} else {
			notifyFailed(again);
		}
	};

	notifyDone(
		key,
		moveToast(key, titleOf(layout, to)),
		back === null ? undefined : { label: "Undo", run: () => void undo(back) },
	);

	return null;
};
