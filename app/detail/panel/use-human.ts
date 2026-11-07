import { useCallback } from "react";
import type { Act } from "../task-actions/index.js";

/** A person's write on `key` through the board's act, so the board does not highlight it as gaffer's. */
export const useHuman = (act: Act, markHuman: (key: string) => void) =>
	useCallback(
		<Result>(key: string, call: () => Promise<Result>): Promise<Result> => {
			markHuman(key);

			return act(call);
		},
		[act, markHuman],
	);

export type Human = ReturnType<typeof useHuman>;
