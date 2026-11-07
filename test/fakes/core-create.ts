import { randomUUID } from "node:crypto";
import type { Flow, Task } from "gaffer";
import type { EngineCore } from "../../src/engine/index.js";
import type { BoardData } from "../../src/flow/index.js";

// The fake core's create over its task map: a repeated requestId returns the first task.
export const coreCreate =
	(
		tasks: Map<string, Task<BoardData>>,
		definitions: Map<string, Flow<BoardData>>,
		enterStage: (taskId: string, stageName: string) => void,
	): EngineCore["create"] =>
	async (definition, stageName, data, options) => {
		const same = [...tasks.values()].find(
			(task) =>
				options?.requestId !== undefined &&
				task.createRequestId === options.requestId,
		);

		if (same) {
			return same.id;
		}

		const id = randomUUID();
		definitions.set(id, definition);
		tasks.set(id, {
			id,
			flowName: definition.name,
			stageName,
			data,
			counter: 0,
			enteredAt: 0,
			effectName: null,
			effectState: null,
			createRequestId: options?.requestId ?? null,
			lastRequestId: null,
			lastRequestCounter: null,
			lastError: null,
		});

		enterStage(id, stageName);

		return id;
	};
