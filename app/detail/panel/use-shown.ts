import { useState } from "react";
import type { TaskDetail } from "../../../src/board/ui.js";
import { useQuery } from "../../shared/index.js";
import { detailStore } from "./store.js";

/** The previous task stays visible, dimmed, until the next one arrives. */
export const useShown = (taskKey: string) => {
	const snapshot = useQuery(detailStore, taskKey);
	const [last, setLast] = useState<TaskDetail | null>(null);

	if (snapshot.value !== null && snapshot.value !== last) {
		setLast(snapshot.value);
	}

	return { detail: snapshot.value ?? last, error: snapshot.error };
};
