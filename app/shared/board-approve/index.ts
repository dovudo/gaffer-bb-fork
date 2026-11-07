import { ButtonId, Stage } from "../../../src/board/ui.js";
import {
	APPROVE_TIMEOUT_MS,
	PAUSED_REASON,
	TIMEOUT_REASON,
} from "../approvals.js";
import type { BoardState } from "../board-state.js";
import { messageOf } from "../fetch-loop.js";
import type { BoardRpc, BoardStore } from "../types/index.js";
import { revertApproval } from "./revert.js";
import { createTimers } from "./timers.js";

type Act = BoardStore["act"];

// Optimistic Approve: merging at once, back in review with a reason on refusal, pause or timeout.
export const createApprover = (
	rpc: BoardRpc,
	state: BoardState,
	act: Act,
	humanKeys: Set<string>,
) => {
	const timers = createTimers();

	const revert = (key: string, since: number, reason: string) =>
		revertApproval(state, key, since, reason);

	const approve = async (key: string) => {
		const since = Date.now();

		humanKeys.add(key);
		state.update({
			approvals: { ...state.current().approvals, [key]: { since } },
		});
		timers.replace(
			key,
			() => {
				if (state.rowOf(key)?.status === Stage.Review) {
					revert(key, since, TIMEOUT_REASON);
				}
			},
			APPROVE_TIMEOUT_MS,
		);

		try {
			const detail = await act(() => rpc.call(ButtonId.Approve, { key }));

			if (detail.paused) {
				revert(key, since, PAUSED_REASON);
			}

			return detail;
		} catch (cause) {
			revert(key, since, messageOf(cause));
			throw cause;
		}
	};

	return { approve, dispose: timers.clear };
};
