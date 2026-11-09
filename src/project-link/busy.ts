import { coreTaskOf } from "../engine/index.js";
import { RUNNING_STAGES } from "../lifecycle/index.js";
import { rolesUnder } from "../spec/index.js";
import type { LinkDeps } from "./types.js";

// The keys of the project's tasks that are at work: an effect runs, or the stage runs the engine or holds a
// builder (under the task's own pin). A task parked with a person is not busy; thread rows are not read, as
// a finished helper thread can stay "starting" in the store.
export const busyKeys = async (
	deps: LinkDeps,
	engine: NonNullable<ReturnType<LinkDeps["engine"]>>,
	projectId: string,
): Promise<string[]> => {
	const keys: string[] = [];

	for (const task of deps.store.listTasks({ projectId })) {
		const core = await coreTaskOf(engine, task.id);
		const stage = core?.stageName;
		const busy =
			core !== undefined &&
			stage !== undefined &&
			(core.effectName !== null ||
				RUNNING_STAGES.includes(stage) ||
				rolesUnder(engine.versions.pinned.ofTask(core), stage).builder);

		if (busy) {
			keys.push(task.key);
		}
	}

	return keys;
};
