import { wakeActionOf } from "../engine/index.js";
import type { Pinned } from "../versions/index.js";
import type { CoreTask } from "./engine-tasks.js";
import type { WaitingView } from "./waiting-view.js";

// The task's wait; null unless it sits in a stage with a wake action under its own pin and has a time to wait for.
export const waitingOf = (
	pinned: Pinned,
	core: CoreTask | undefined,
): WaitingView => {
	const until = core?.data.waitUntil;

	return core && until && pinned.ok && wakeActionOf(pinned.spec, core.stageName)
		? {
				until,
				waitFor: core.data.waitFor ?? null,
				count: core.data.waitCount ?? 0,
			}
		: null;
};
