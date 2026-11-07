import type { BoardState } from "../board-state.js";

// Sets the reason of `key` unless a newer click replaced that approval.
export const revertApproval = (
	state: BoardState,
	key: string,
	since: number,
	reason: string,
) => {
	const { approvals } = state.current();

	if (approvals[key]?.since === since) {
		state.update({ approvals: { ...approvals, [key]: { since, reason } } });
	}
};
