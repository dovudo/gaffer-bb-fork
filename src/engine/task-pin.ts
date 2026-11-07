import type { Task as CoreTask } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { Store, Task } from "../store/index.js";
import {
	type Pinned,
	type PinnedSpecs,
	pinnedSpecs,
} from "../versions/index.js";
import type { Engine } from "./types.js";

// One resolver per call: the engine's cached one when it runs, else pinnedSpecs over the store.
export const pinResolver = (store: Store, engine: Engine | null): PinnedSpecs =>
	engine?.versions.pinned ?? pinnedSpecs(store);

// The task's pin: the core task's when there is one, else store.taskFlowVersion.
export const taskPinned = (
	store: Store,
	resolver: PinnedSpecs,
	task: Task,
	core?: CoreTask<BoardData>,
): Pinned =>
	core
		? resolver.ofTask(core)
		: resolver.ofVersion(store.taskFlowVersion(task.id));
