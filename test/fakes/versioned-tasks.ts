import { ensureCoreTask } from "../../src/engine/index.js";
import type { VersionedEngine } from "./types.js";

// Stores a version of the test project and registers it, as apply does after its checks.
export const addVersion = (versioned: VersionedEngine, spec: unknown) => {
	const row = versioned.store.addFlowVersion(
		versioned.project.id,
		JSON.stringify(spec),
	);
	versioned.engine.versions.refresh();

	return row;
};

// A new task (pinned to the project's latest version) whose core task sits idle in `stage`.
export const idleTaskIn = async (
	versioned: VersionedEngine,
	stage: string,
	title = "task",
) => {
	const task = versioned.addTask(title);
	const coreTaskId = await ensureCoreTask(versioned.engine, task.id);
	versioned.fake.enter(coreTaskId, stage);
	versioned.fake.hooks.finish(coreTaskId);

	return { task, coreTaskId };
};

// The fake core's live task (not a snapshot), for tests that set its state by hand.
export const liveCore = (versioned: VersionedEngine, coreTaskId: string) => {
	const core = versioned.fake.tasks.get(coreTaskId);

	if (!core) {
		throw new Error(`no core task ${coreTaskId}`);
	}

	return core;
};
