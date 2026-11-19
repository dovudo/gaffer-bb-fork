import { createTask } from "../board/create.js";
import type { BoardPorts } from "../board/types.js";
import type { Engine } from "../engine/index.js";
import { hermesClient, hermesService, realHermesCli } from "../hermes/index.js";
import type { Store } from "../store/index.js";

const sleepFor = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));

// Hermes inside Gaffer (ADR 0071): `bb hermes review…` run from the plugin server (never from a thread, so
// Hermes' allowAgentTasks guard does not apply), tasks made the board's ordinary way. The board's ports are
// read when used: they are set up after the engine, which runs the sync.
export const hermesWiring = (
	store: Store,
	engine: () => Engine | null,
	board: () => BoardPorts,
	warn: (message: string) => void,
) =>
	hermesService({
		store,
		engine,
		client: hermesClient(realHermesCli(process.env)),
		createTask: async (input) => {
			const detail = await createTask(board(), {
				...input,
				status: "backlog",
			});
			const task = store.getTaskByKey(detail.task.key);

			if (!task) {
				throw new Error(`task ${detail.task.key} not found after create`);
			}

			return { id: task.id, key: task.key };
		},
		now: Date.now,
		sleep: sleepFor,
		warn,
		changed: () => board().changed(),
	});
