import { reconcileTask } from "./reconcile.js";
import type { Engine } from "./types.js";

// Lock-free; a failing intent warns and stays.
export const reconcileProject = async (
	engine: Engine,
	projectId: string,
): Promise<void> => {
	for (const intent of engine.store.projectFlowMigrations(projectId)) {
		await reconcileTask(engine, intent).catch(engine.onError);
	}
};

// At plugin build: each project with intents under its own project key.
export const reconcileAll = async (engine: Engine): Promise<void> => {
	const projectIds = new Set(
		engine.store
			.allFlowMigrations()
			.flatMap(
				(intent) => engine.store.getTaskById(intent.taskId)?.projectId ?? [],
			),
	);

	for (const projectId of projectIds) {
		await engine.versions.serialize(projectId, () =>
			reconcileProject(engine, projectId),
		);
	}
};
