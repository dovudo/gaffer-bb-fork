import type { TaskDetail } from "../../src/board/ui.js";
import { isNotFound } from "../../src/ui/index.js";
import { createQueryStore } from "./query-store/index.js";
import type { QuerySnapshot } from "./query-types.js";
import type { Rpc } from "./types/index.js";
import { useQuery } from "./use-query.js";

export type TaskSnapshot = QuerySnapshot<TaskDetail>;

// Live task details for the chat card and its side panel: one shared entry per key,
// refetched only on `gaffer-changed`. A failed fetch keeps the last value; an unknown
// key sets `notFound`.
const taskStore = createQueryStore<Rpc, TaskDetail>({
	fetch: (rpc, key) => rpc.call("task", { key }),
	isNotFound,
});

// `value` stays null until loaded or when the key is unknown.
export const useTaskCard = (key: string): TaskSnapshot =>
	useQuery(taskStore, key);
