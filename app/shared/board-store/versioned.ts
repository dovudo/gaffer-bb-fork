import type { BoardState } from "../board-state.js";
import { messageOf } from "../fetch-loop.js";
import type { BoardStore, VersionedCall } from "../types/index.js";

// Runs a version-checked call on a card through `act`: the error message, or null on success.
export const createVersioned =
	(state: BoardState, act: BoardStore["act"], humanKeys: Set<string>) =>
	async (key: string, call: VersionedCall) => {
		const version = state.rowOf(key)?.version;

		if (version === undefined) {
			return "task not on the board";
		}

		humanKeys.add(key);

		try {
			const result = await act(() => call(version));

			return result.ok ? null : result.conflict.message;
		} catch (cause) {
			return messageOf(cause);
		}
	};
