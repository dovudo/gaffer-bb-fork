import type { ActResult, HermesAct, HermesService } from "../hermes/index.js";
import type { BoardPorts } from "./types.js";

const UNAVAILABLE: ActResult = {
	ok: false,
	message: "Связь с Hermes в Gaffer выключена.",
};

const taskIdOf = (ports: BoardPorts, key: string) => {
	const task = ports.store.getTaskByKey(key);

	if (!task) {
		throw new Error(`Task not found: ${key}`);
	}

	return task.id;
};

// The Hermes card of a task (ADR 0071); absent `ports.hermes` reads no card and refuses the actions.
export const hermesHandlers = (ports: BoardPorts) => {
	const run = async (
		key: string,
		work: (hermes: HermesService, taskId: string) => Promise<ActResult>,
	): Promise<ActResult> => {
		if (!ports.hermes) {
			return UNAVAILABLE;
		}

		const done = await work(ports.hermes, taskIdOf(ports, key));

		ports.changed();

		return done;
	};

	return {
		hermesGet: async (input: { key: string }) =>
			ports.hermes ? ports.hermes.card(taskIdOf(ports, input.key)) : null,
		hermesAnswer: async (input: {
			key: string;
			choices: Record<string, number>;
			text: string | null;
		}) =>
			run(input.key, (hermes, taskId) =>
				hermes.answer(taskId, input.choices, input.text),
			),
		hermesAct: async (input: { key: string; act: HermesAct }) =>
			run(input.key, (hermes, taskId) => hermes.act(taskId, input.act)),
	};
};
