import { pinResolver, taskPinned } from "../engine/index.js";
import { goalHoldOf } from "../goal-budget/index.js";
import {
	DEFAULT_MAX_RUNNING_TOTAL,
	type Item,
	queued,
	queueVerdicts,
} from "../queue/index.js";
import type { Task } from "../store/index.js";
import type { Pinned } from "../versions/index.js";
import { type CoreTask, engineTasks } from "./engine-tasks.js";
import type { QueueView } from "./queue-view.js";
import type { BoardPorts } from "./types.js";

// What the queue says about every queued task of the board, by store task id. The limits are across projects, so
// it reads every project's tasks. Empty while the engine starts.
export const queueViews = async (
	ports: BoardPorts,
	cores: ReadonlyMap<string, CoreTask>,
): Promise<Map<string, QueueView>> => {
	const resolver = pinResolver(ports.store, ports.engine());
	const items = ports.store.listTasks().flatMap((task): Item[] => {
		const core = cores.get(task.id);
		const pinned = core && taskPinned(ports.store, resolver, task, core);

		return core ? [{ task, core, spec: pinned?.ok ? pinned.spec : null }] : [];
	});

	if (!items.some(queued)) {
		return new Map();
	}

	const { health } = ports;
	const limits = await ports.queueLimits?.();
	const { verdicts } = await queueVerdicts(
		{
			store: ports.store,
			maxTotal: limits?.maxTotal ?? DEFAULT_MAX_RUNNING_TOTAL,
			goalHold: goalHoldOf(ports.store),
			...(health ? { health: (project) => health.of(project) } : {}),
		},
		items,
	);

	return new Map(
		[...verdicts].map(([taskId, verdict]) => [
			taskId,
			{ position: verdict.position, reason: verdict.reason },
		]),
	);
};

// One task's view, read only for a task that sits in its flow's queue stage.
export const queueViewOf = async (
	ports: BoardPorts,
	task: Task,
	core: CoreTask | undefined,
	pinned: Pinned | undefined,
): Promise<QueueView> => {
	if (!core || !queued({ task, core, spec: pinned?.ok ? pinned.spec : null })) {
		return null;
	}

	return (
		(await queueViews(ports, await engineTasks(ports))).get(task.id) ?? null
	);
};
