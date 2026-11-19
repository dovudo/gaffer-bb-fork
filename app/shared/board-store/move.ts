import { applyMove, rollbackMove } from "../../../src/ui/index.js";
import type { BoardState } from "../board-state.js";
import { messageOf } from "../fetch-loop.js";
import type { BoardRpc, BoardStore } from "../types/index.js";

// Optimistic move to a stage id; if the server refuses it, only that row goes back and the refusal comes
// back for the caller to show next to the control that moved it.
export const createMove =
	(
		rpc: BoardRpc,
		state: BoardState,
		act: BoardStore["act"],
		humanKeys: Set<string>,
	): BoardStore["move"] =>
	async (key, to) => {
		const before = state.rowOf(key);

		if (before === undefined) {
			return null;
		}

		const undo = () =>
			state.setRows((current) => current && rollbackMove(current, key, before));

		humanKeys.add(key);
		state.setRows((current) => current && applyMove(current, key, to));

		try {
			const result = await act(() =>
				rpc.call("move", { key, version: before.version, to }),
			);

			if (result.ok) {
				return null;
			}

			undo();

			return result.conflict.message;
		} catch (cause) {
			undo();

			return messageOf(cause);
		}
	};
