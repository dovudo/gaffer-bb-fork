import type { Core } from "../core/index.js";
import type { BoardData } from "../flow/index.js";
import type { EngineCore } from "./types.js";

export const engineCoreOf = (core: Core): EngineCore => ({
	create: (definition, stageName, data, options) =>
		core.create(definition, stageName, data, options),
	call: (taskId, effectName, options) => core.call(taskId, effectName, options),
	update: async (taskId, change) => {
		await core.update<BoardData>(taskId, change);
	},
	getTask: (taskId) => core.getTask<BoardData>(taskId),
	listTasks: () => core.listTasks<BoardData>(),
});
