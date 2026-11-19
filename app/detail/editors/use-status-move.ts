import { useState } from "react";
import type { BoardLayout } from "../../../src/board/ui.js";
import { type ConfirmCopy, moveConfirm } from "../../../src/ui/index.js";
import { type MoveTask, moveWithToast } from "../../shared/index.js";

// The status menu's move: at once with a toast (and Undo where cheap), or first the confirmation of a move
// that cancels the task or stops its agent. The refusal stays under the status line.
export const useStatusMove = (
	key: string,
	from: string,
	layout: BoardLayout | null,
	move: MoveTask,
) => {
	const [pending, setPending] = useState<{
		to: string;
		copy: ConfirmCopy;
	} | null>(null);
	const [error, setError] = useState<string | null>(null);

	const run = async (to: string) => {
		setError(null);

		const refused = layout
			? await moveWithToast(move, layout, key, from, to)
			: await move(key, to);

		setError(refused);
	};

	const pick = (to: string) => {
		const copy = layout && moveConfirm(layout, key, from, to);

		setError(null);

		if (copy) {
			setPending({ to, copy });
		} else {
			void run(to);
		}
	};

	const confirm = () => {
		if (pending) {
			setPending(null);
			void run(pending.to);
		}
	};

	return { pending, error, pick, confirm, dismiss: () => setPending(null) };
};
