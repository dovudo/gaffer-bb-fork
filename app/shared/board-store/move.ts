import { applyMove, rollbackMove } from "../../../src/ui/index.js";
import type { BoardState } from "../board-state.js";
import type { BoardRpc, BoardStore } from "../types/index.js";

// Optimistic move to a stage id; if the server refuses it, only that row goes back.
export const createMove =
	(
		rpc: BoardRpc,
		state: BoardState,
		act: BoardStore["act"],
		humanKeys: Set<string>,
	) =>
	(key: string, to: string) => {
		const before = state.rowOf(key);

		if (before === undefined) {
			return;
		}

		const undo = () =>
			state.setRows((current) => current && rollbackMove(current, key, before));

		humanKeys.add(key);
		state.setRows((current) => current && applyMove(current, key, to));
		void act(() =>
			rpc.call("move", { key, version: before.version, to }).then(
				(result) => {
					if (!result.ok) {
						undo();
						state.report(new Error(result.conflict.message));
					}
				},
				(cause: unknown) => {
					undo();
					state.report(cause);
				},
			),
		);
	};
