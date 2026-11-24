import { readContract } from "../contract/index.js";
import { pinResolver, taskPinned } from "../engine/index.js";
import { EVALUATOR_PRESET } from "../evaluator/index.js";
import { PLANNER_PRESET } from "../plan/index.js";
import { ColumnRole, columnRoleOf } from "../spec/index.js";
import { LiveStatus, REFERENCE_PRESET } from "../store/index.js";
import type { ProjectRef, TaskSource } from "../triage/index.js";
import { engineTasks, stageIdFor } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

// Where a task can be waiting on a person or on nothing: not working, not waiting for a time, not a goal, not over.
const ELIGIBLE: ReadonlySet<ColumnRole> = new Set([
	ColumnRole.Backlog,
	ColumnRole.Queue,
	ColumnRole.Attention,
	ColumnRole.Review,
]);

const LIVE = new Set([LiveStatus.Starting, LiveStatus.Working]);
// Threads that are not the task's own agent: a reference session, the evaluator, the planner.
const NOT_AGENT = new Set([REFERENCE_PRESET, EVALUATOR_PRESET, PLANNER_PRESET]);

const contractOf = (ports: BoardPorts, taskId: string) => {
	try {
		return readContract(ports.store, taskId);
	} catch {
		return undefined;
	}
};

// Gaffer tasks whose latest agent thread has ended and that nothing is running for (ADR 0063): open, in a
// stage whose role is not Working, Waiting or Goal, with no live builder. A task that never ran has no thread.
export const triageTaskSources = async (
	ports: BoardPorts,
): Promise<TaskSource[]> => {
	const cores = await engineTasks(ports);
	const resolver = pinResolver(ports.store, ports.engine());
	const names = new Map(
		ports.store.listProjects().map((project) => [project.id, project]),
	);
	const sources: TaskSource[] = [];

	for (const task of ports.store.listTasks({ activeProjects: true })) {
		const project = names.get(task.projectId);
		const threads = ports.store
			.listTaskThreads(task.id)
			.filter((thread) => !NOT_AGENT.has(thread.presetName));
		const latest = threads.at(-1);

		if (
			!project?.bbProjectId ||
			!latest ||
			threads.some((thread) => LIVE.has(thread.liveStatus))
		) {
			continue;
		}

		const core = cores.get(task.id);
		const pinned = taskPinned(ports.store, resolver, task, core);
		const stage = stageIdFor(task, core);

		if (!pinned.ok || !ELIGIBLE.has(columnRoleOf(pinned.spec, stage))) {
			continue;
		}

		const contract = contractOf(ports, task.id);

		sources.push({
			taskId: task.id,
			key: task.key,
			title: task.title,
			description: task.description,
			stage,
			stopReason: core?.data.reason ?? null,
			goal: contract?.goal ?? null,
			criteria: (contract?.criteria ?? []).map((item) => ({
				id: item.id,
				text: item.text,
				status: item.status,
				priority: item.priority,
			})),
			threadId: latest.threadId,
			taskUpdatedAt: Date.parse(task.updatedAt),
			bbProjectId: project.bbProjectId,
			bbProjectName: project.name,
		});
	}

	return sources;
};

// Projects triage may put new tasks in: not archived.
export const triageProjects = (ports: BoardPorts): ProjectRef[] =>
	ports.store
		.listProjects()
		.filter((project) => project.archivedAt === null)
		.map((project) => ({
			id: project.id,
			prefix: project.prefix,
			name: project.name,
			bbProjectId: project.bbProjectId,
		}));
