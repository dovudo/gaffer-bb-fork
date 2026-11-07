import type { TaskDetail } from "../../../src/board/ui.js";
import { createQueryStore, type Rpc } from "../../shared/index.js";

/** One entry per task key; a failed load keeps the detail shown and fills the error line. */
export const detailStore = createQueryStore<Rpc, TaskDetail>({
	fetch: (rpc, key) => rpc.call("task", { key }),
});
