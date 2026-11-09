import { FLOW_NAME, StageName } from "../flow/index.js";
import { backfill } from "./backfill.js";
import { CHANGED_CHANNEL } from "./call.js";
import { followStage } from "./follow.js";
import { scheduleDependencies } from "./schedule.js";
import type { Engine } from "./types.js";

const STATUS_CHANNEL = "gaffer-task-status";
const TOAST_STAGES: string[] = [
	StageName.Review,
	StageName.NeedsHuman,
	StageName.Done,
];

// Returns one pass: it creates missing core tasks, then makes the store follow the core's stages.
export const createProjection = (engine: Engine) => {
	const prints = new Map<string, string>();
	const stages = new Map<string, string>();
	const warned = new Set<string>();

	return async () => {
		await backfill(engine);

		for (const core of await engine.core.listTasks()) {
			const link = engine.store.findByCoreTask(core.id);
			const task = link && engine.store.getTaskById(link.taskId);

			if (core.flowName !== FLOW_NAME || !task) {
				continue;
			}

			followStage(engine, task, core);

			const print = [
				core.stageName,
				core.effectName,
				core.effectState,
				core.lastError?.message,
				core.counter,
			].join("|");

			if (prints.get(core.id) === print) {
				continue;
			}

			prints.set(core.id, print);
			engine.publish(CHANGED_CHANNEL, {});

			const before = stages.get(core.id);
			stages.set(core.id, core.stageName);

			if (
				before &&
				before !== core.stageName &&
				TOAST_STAGES.includes(core.stageName)
			) {
				engine.publish(STATUS_CHANNEL, {
					key: task.key,
					title: task.title,
					status: core.stageName,
				});
			}
		}

		await scheduleDependencies(engine, warned).catch(engine.onError);
	};
};
