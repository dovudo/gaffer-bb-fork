import { StageName } from "../flow/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { overlap } from "../touches/index.js";
import type { Item } from "./snapshot.js";
import { queueStageOf, runningStage } from "./stages.js";

// A task that has started and not yet merged: its start is accepted, the machine works on it, or it waits for
// review or the merge.
const active = (item: Item) =>
	(Boolean(item.core.effectName) &&
		item.core.stageName === queueStageOf(item.spec ?? KANBAN_SPEC)) ||
	runningStage(item.spec ?? KANBAN_SPEC, item.core.stageName) ||
	item.core.stageName === StageName.Review ||
	item.core.stageName === StageName.Merging;

// The key of a running or not yet merged task of the same goal whose areas overlap this task's (ADR 0078), or
// null. A task with unknown areas is never held.
export const sameFilesAs = (
	items: readonly Item[],
	task: { id: string; parentTaskId: string | null },
	touchesOf: (taskId: string) => string[] | null,
): string | null => {
	const own = touchesOf(task.id);

	if (!task.parentTaskId || !own) {
		return null;
	}

	const found = items.find(
		(other) =>
			other.task.id !== task.id &&
			other.task.parentTaskId === task.parentTaskId &&
			active(other) &&
			overlap(own, touchesOf(other.task.id)) !== null,
	);

	return found?.task.key ?? null;
};
