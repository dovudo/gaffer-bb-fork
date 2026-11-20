import type { Task as CoreTask } from "gaffer";
import { waitingOn } from "../deps/index.js";
import type { BoardData } from "../flow/index.js";
import type { Health } from "../project-health/state.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import type { Project, Store, Task } from "../store/index.js";
import { decide } from "./decide.js";
import { sameFilesAs } from "./same-files.js";
import { queueStageOf, runningStage } from "./stages.js";
import type { Entry, Verdict } from "./types.js";

// A task with its core task and the spec it is pinned to (null: the built-in one, as rolesUnder reads it).
export type Item = {
	task: Task;
	core: CoreTask<BoardData>;
	spec: FlowSpec | null;
};

export type SnapshotDeps = {
	store: Pick<
		Store,
		| "getProject"
		| "getSettings"
		| "settingsConfigured"
		| "blockersOf"
		| "getPlanData"
		| "taskTouches"
	>;
	// The project's health; absent or throwing reads as unknown (never as missing).
	health?: (project: Project) => Promise<Health>;
	maxTotal: number;
	// Whether the task's goal used up its token budget (ADR 0076); absent is never.
	goalHold?: (task: Task) => boolean;
};

export const queued = (item: Item) =>
	item.core.stageName === queueStageOf(item.spec ?? KANBAN_SPEC);

const maxRunningOf = (deps: SnapshotDeps, projectId: string) => {
	try {
		return deps.store.settingsConfigured(projectId)
			? deps.store.getSettings(projectId).maxRunning
			: null;
	} catch {
		return null;
	}
};

const healthOf = async (deps: SnapshotDeps, project: Project) => {
	try {
		return (await deps.health?.(project))?.state;
	} catch {
		return undefined;
	}
};

// When the task entered its stage, as the engine stamped it; an unstamped task counts from its last edit.
const sinceOf = (item: Item) => {
	const stamp = item.core.data.queuedAt;

	return stamp?.counter === item.core.counter
		? stamp.at
		: Date.parse(item.task.updatedAt);
};

const entryOf = async (
	deps: SnapshotDeps,
	project: Project,
	item: Item,
	cache: Map<string, Awaited<ReturnType<typeof healthOf>>>,
	items: readonly Item[],
): Promise<Entry> => {
	const maxRunning = maxRunningOf(deps, project.id);

	if (!cache.has(project.id)) {
		cache.set(project.id, await healthOf(deps, project));
	}

	return {
		taskId: item.task.id,
		key: item.task.key,
		number: item.task.number,
		projectId: project.id,
		prefix: project.prefix,
		priority: item.task.priority,
		since: sinceOf(item),
		blockedBy: waitingOn(deps.store, item.task.id).keys,
		goalId: item.task.parentTaskId,
		touches: deps.store.taskTouches(item.task.id),
		sameFiles: sameFilesAs(items, item.task, deps.store.taskTouches),
		held: item.core.data.held === true,
		goalOver: deps.goalHold?.(item.task) ?? false,
		failed: item.core.data.queueError ?? null,
		archived: project.archivedAt !== null,
		configured: maxRunning !== null,
		health: cache.get(project.id),
		maxRunning: maxRunning ?? 0,
	};
};

// Every queued task with the queue's verdict on it, over the whole board (the limits are across projects).
export const queueVerdicts = async (
	deps: SnapshotDeps,
	items: readonly Item[],
): Promise<{ entries: Entry[]; verdicts: Map<string, Verdict> }> => {
	const byProject = new Map<string, number>();
	const entries: Entry[] = [];
	const health = new Map<string, Awaited<ReturnType<typeof healthOf>>>();

	for (const item of items) {
		const project = deps.store.getProject(item.task.projectId);

		if (!project) {
			continue;
		}

		// A start that is accepted and not yet run already holds its slot.
		if (queued(item) && !item.core.effectName) {
			entries.push(await entryOf(deps, project, item, health, items));
		} else if (
			queued(item) ||
			runningStage(item.spec ?? KANBAN_SPEC, item.core.stageName)
		) {
			byProject.set(project.id, (byProject.get(project.id) ?? 0) + 1);
		}
	}

	return {
		entries,
		verdicts: decide(entries, { byProject, maxTotal: deps.maxTotal }),
	};
};
