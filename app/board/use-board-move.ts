import { useState } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import {
	type ConfirmCopy,
	moveConfirm,
	plainError,
} from "../../src/ui/index.js";
import {
	type MoveTask,
	moveWithToast,
	useBoardLayout,
} from "../shared/index.js";
import type { DragState } from "./use-drag.js";

export interface PendingMove {
	key: string;
	from: string;
	to: string;
	copy: ConfirmCopy;
}

// A drop's move: at once with a toast (and Undo where cheap), or first a confirmation when it cancels the
// task or stops the agent (moveConfirm). A refusal shows in the board's notice, in plain words.
export const useBoardMove = (
	all: readonly BoardRow[],
	move: MoveTask,
	state: DragState,
) => {
	const layout = useBoardLayout();
	const [pending, setPending] = useState<PendingMove | null>(null);

	const run = async (key: string, from: string, to: string) => {
		const refused = await moveWithToast(move, layout, key, from, to);

		if (refused !== null) {
			state.setDropNotice(plainError(refused));
		}
	};

	const request = (key: string, to: string) => {
		const from = all.find((row) => row.key === key)?.stage;

		if (from === undefined) {
			return;
		}

		const copy = moveConfirm(layout, key, from, to);

		if (copy) {
			setPending({ key, from, to, copy });
		} else {
			void run(key, from, to);
		}
	};

	const confirm = () => {
		if (pending) {
			setPending(null);
			void run(pending.key, pending.from, pending.to);
		}
	};

	return { pending, request, confirm, dismiss: () => setPending(null) };
};
