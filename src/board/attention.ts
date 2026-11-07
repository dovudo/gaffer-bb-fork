import { Stage } from "../store/index.js";
import type { BoardPorts } from "./types.js";

export const attentionOf = (ports: BoardPorts) => {
	const tasks = ports.store.listTasks();

	return {
		needsHuman: tasks.filter((task) => task.stage === Stage.NeedsHuman).length,
		review: tasks.filter((task) => task.stage === Stage.Review).length,
	};
};
