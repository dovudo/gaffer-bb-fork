import { pinResolver, shownFailure, taskPinned } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import { readPrStatus } from "../goals/index.js";
import type { Task } from "../store/index.js";
import { briefViewOf, ruleUseOf } from "./brief-view.js";
import { columnOfStage } from "./columns.js";
import { cycleOf } from "./cycle.js";
import { commentView, revertOf, threadOf } from "./detail-parts.js";
import { taskStageFields } from "./detail-stage.js";
import {
	type CoreTask,
	engineTaskOf,
	engineTasks,
	stageFor,
	stageOf,
} from "./engine-tasks.js";
import { goalRowFields } from "./goal-rows.js";
import { goalSpendOf } from "./goal-spend.js";
import { hermesDetailOf } from "./hermes-rows.js";
import { historyOf } from "./history.js";
import { ledgerRowOf } from "./ledger-row.js";
import { machineLineOf, machineNames } from "./machine-line.js";
import { outageRetryOf } from "./outage-retry.js";
import { prOf } from "./pr.js";
import { queueViewOf } from "./queue.js";
import { reviewOf } from "./review.js";
import { taskRowOf } from "./rows.js";
import type { TaskDetail } from "./schema-detail.js";
import { linearDetailOf } from "./sync-rows.js";
import { taskModelOf } from "./task-model.js";
import { tokenUsageOf } from "./token-fields.js";
import type { BoardPorts } from "./types.js";
import { waitingOf } from "./waiting.js";

export const requireTaskByKey = (ports: BoardPorts, key: string) => {
	const task = ports.store.getTaskByKey(key);

	if (!task) {
		throw new Error(`task ${key} not found`);
	}

	return task;
};

export const detailOf = async (
	ports: BoardPorts,
	task: Task,
): Promise<TaskDetail> => {
	const { store } = ports;
	const core = await engineTaskOf(ports, task.id).catch(() => undefined);
	const project = store.getProject(task.projectId);
	const pinned = core
		? taskPinned(store, pinResolver(store, ports.engine()), task, core)
		: undefined;
	const cycle = pinned ? cycleOf(ports, task, core, pinned) : null;
	const kids = store
		.listTasks({ projectId: task.projectId })
		.filter((child) => child.parentTaskId === task.id);
	const goal = goalRowFields(store, task, kids);
	const none = new Map<string, CoreTask>();
	const goalCores =
		kids.length > 0 ? await engineTasks(ports).catch(() => none) : none;

	return {
		task: taskRowOf(store, task, core),
		column: columnOfStage(stageFor(task, core)),
		...taskStageFields(ports, task, core),
		...hermesDetailOf(store, task.id),
		...linearDetailOf(store, task.id),
		comments: store.listComments(task.id).map(commentView),
		ledger: ledgerRowOf(task, core),
		pr: goal?.pr ?? prOf(core, readPrStatus(store, task.id)),
		...(goal ? { goalBranch: goal.goalBranch } : {}),
		...(kids.length > 0
			? goalSpendOf(ports, task, kids, (taskId) => goalCores.get(taskId))
			: {}),
		...(await reviewOf(ports, task, core)),
		history: historyOf(core, Date.parse(task.updatedAt)),
		deps: store.blockersOf(task.id).map((blocker) => ({
			key: blocker.key,
			title: blocker.title,
			column: columnOfStage(blocker.stage),
			source: "explicit" as const,
		})),
		effectError: core && pinned ? shownFailure(pinned, core) : null,
		adoptable:
			stageOf(core) === StageName.NeedsHuman && Boolean(core?.data.branch),
		tracker: project
			? { prefix: project.prefix, projectName: project.name }
			: null,
		events: [],
		attachments: [],
		thread: threadOf(store, task, core),
		stopping: false,
		waiting: pinned ? waitingOf(pinned, core) : null,
		outageRetry: outageRetryOf(ports, task.id, core),
		queue: await queueViewOf(ports, task, core, pinned),
		machineLine: machineLineOf(ports, await machineNames(ports), core),
		taskModel: taskModelOf(store, task.id),
		tokenUsage: tokenUsageOf(ports, task, core),
		brief: briefViewOf(store.getBrief(task.id), core),
		ruleUse: ruleUseOf(store, task.id),
		...(cycle ? { cycle } : {}),
		children: kids.map((child) => ({
			key: child.key,
			title: child.title,
			status: child.stage,
		})),
		childEdges: null,
		revert: revertOf(core),
	};
};

export const detailByKey = async (ports: BoardPorts, key: string) =>
	detailOf(ports, requireTaskByKey(ports, key));
