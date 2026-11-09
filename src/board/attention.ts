import { pinResolver, taskPinned, unparkedFailure } from "../engine/index.js";
import { Stage } from "../store/index.js";
import { engineTasks } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

// The custom stage of a task whose pull request waits for a check (ADR 0042). The stored stage does not
// follow a custom stage, so these are counted from the core's stages.
const PR_OPEN = "pr_open";

export const attentionOf = async (ports: BoardPorts) => {
	const tasks = ports.store.listTasks();
	const cores = await engineTasks(ports);
	const resolver = pinResolver(ports.store, ports.engine());
	// A task whose effect threw waits on a person even before the engine parks it (needs_human).
	const failed = tasks.filter((task) => {
		const core = cores.get(task.id);

		return (
			core &&
			unparkedFailure(taskPinned(ports.store, resolver, task, core), core)
		);
	});

	return {
		needsHuman:
			tasks.filter((task) => task.stage === Stage.NeedsHuman).length +
			failed.filter((task) => task.stage !== Stage.NeedsHuman).length,
		review: tasks.filter((task) => task.stage === Stage.Review).length,
		prOpen: [...cores.values()].filter((core) => core.stageName === PR_OPEN)
			.length,
	};
};
