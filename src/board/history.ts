import { StageName } from "../flow/index.js";
import { type CoreTask, stageOf } from "./engine-tasks.js";
import type { TaskDetail } from "./schema-detail.js";

// The core keeps no readable history here; the run and the needs-human reason are what the panel reads.
export const historyOf = (core: CoreTask | undefined, at: number) => {
	const history: TaskDetail["history"] = [];

	if (core?.data.threadId) {
		history.push({
			at,
			event: "run",
			detail: `${core.data.attempts ?? 1} build thread ${core.data.threadId}`,
		});
	}

	if (stageOf(core) === StageName.NeedsHuman && core?.data.reason) {
		history.push({ at, event: "needs-human", detail: core.data.reason });
	}

	return history;
};
