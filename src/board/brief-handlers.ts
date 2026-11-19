import { briefAgain } from "../briefer/index.js";
import { pinResolver, taskPinned } from "../engine/index.js";
import { rolesUnder } from "../spec/index.js";
import { detailOf, requireTaskByKey } from "./detail.js";
import { engineTaskOf } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

// "Разобрать заново" on the decision card (ADR 0069): the current stop's brief is written again.
export const briefHandlers = (ports: BoardPorts) => ({
	briefAgain: async (input: { key: string }) => {
		const task = requireTaskByKey(ports, input.key);
		const core = await engineTaskOf(ports, task.id);
		const pinned = core
			? taskPinned(
					ports.store,
					pinResolver(ports.store, ports.engine()),
					task,
					core,
				)
			: undefined;

		if (!core || !pinned || !rolesUnder(pinned, core.stageName).attention) {
			throw new Error(
				`Gaffer: ${task.key} does not wait for you, there is nothing to brief`,
			);
		}

		await briefAgain(ports.store, ports.threads, task.id, core.counter);
		ports.changed();

		return detailOf(ports, task);
	},
});
