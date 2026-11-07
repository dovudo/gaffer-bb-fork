import { useCallback } from "react";
import type { TaskDetail } from "../../../src/board/ui.js";
import { detailStore } from "./store.js";

/** A refused approval shows its reason in the Human review section, not as an error. */
export const useApprove = (
	approveOnBoard: (key: string) => Promise<TaskDetail>,
) =>
	useCallback(
		async (key: string) => {
			const ticket = detailStore.begin(key);

			try {
				detailStore.commit(ticket, await approveOnBoard(key));
			} catch {
				// useBoard keeps the reason on the approval.
			}
		},
		[approveOnBoard],
	);
