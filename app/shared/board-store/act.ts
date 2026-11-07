import type { FetchLoop } from "../query-types.js";
import type { BoardStore } from "../types/index.js";

// Runs a local action as pending: fetched views are held meanwhile, and one refetch
// follows when the last pending action ends.
export const createAct = (
	pending: { count: number },
	loop: FetchLoop,
	refetch: () => void,
): BoardStore["act"] => {
	return async (action) => {
		pending.count += 1;

		try {
			return await action();
		} finally {
			pending.count -= 1;
			// A fetch that started before this action ended shows an older view.
			loop.begin();

			if (pending.count === 0) {
				refetch();
			}
		}
	};
};
