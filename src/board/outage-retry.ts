import { outageNext } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import { outageRetry } from "../ui/needs-you-ask.js";
import type { CoreTask } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

// Gaffer's next retry by itself of a task parked on an outage, as the projection planned it; null otherwise.
export const outageRetryOf = (
	ports: BoardPorts,
	taskId: string,
	core: CoreTask | undefined,
) => {
	const outages = ports.engine()?.outages;

	if (
		!outages ||
		!core ||
		core.stageName !== StageName.NeedsHuman ||
		core.effectName ||
		!outageRetry(core.data.reason ?? "")
	) {
		return null;
	}

	return outageNext(outages, taskId, core.counter);
};
