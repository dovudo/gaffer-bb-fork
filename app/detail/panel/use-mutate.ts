import { useCallback } from "react";
import type { TaskDetail } from "../../../src/board/ui.js";
import { runDetailCall } from "../task-actions/index.js";
import { detailStore } from "./store.js";
import type { Human } from "./use-human.js";

/** Every write takes a ticket on its task's entry; only the newest one may publish. */
export const useMutate = (human: Human) =>
	useCallback(
		(key: string, call: () => Promise<TaskDetail>) =>
			runDetailCall(detailStore, key, () => human(key, call)),
		[human],
	);
