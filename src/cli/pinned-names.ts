import { pinResolver, taskPinned } from "../engine/index.js";
import type { Task } from "../store/index.js";
import { InternalEffect } from "../versions/index.js";
import type { CliDeps, PinnedNames } from "./types.js";

const INTERNAL: string[] = Object.values(InternalEffect);

// The names the task's stored pin defines (taskPinned over pinResolver(store, engine()), ADR 0037):
// its stage ids, and its effect names without the InternalEffect values. undefined when the pin is
// unreadable: knownName then skips its check and the engine reports the reason.
export const pinnedNames = (
	deps: Pick<CliDeps, "store" | "engine">,
	task: Task,
): PinnedNames | undefined => {
	const pinned = taskPinned(
		deps.store,
		pinResolver(deps.store, deps.engine()),
		task,
	);

	if (!pinned.ok) {
		return undefined;
	}

	return {
		stages: Object.keys(pinned.spec.stages),
		effects: Object.keys(pinned.spec.effects).filter(
			(name) => !INTERNAL.includes(name),
		),
	};
};
