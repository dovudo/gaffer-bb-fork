import { HealthState } from "../project-health/state.js";
import { Priority } from "../store/types.js";
import { overlap } from "../touches/index.js";
import {
	ARCHIVED,
	BB_MISSING,
	blockedText,
	failedText,
	GOAL_OVER,
	HELD,
	MANUAL,
	NOT_SET_UP,
	projectFullText,
	STARTS_NEXT,
	sameFilesText,
	totalFullText,
} from "./text.js";
import type { Entry, Load, Verdict } from "./types.js";

const RANK: Record<Priority, number> = {
	[Priority.Urgent]: 0,
	[Priority.High]: 1,
	[Priority.Medium]: 2,
	[Priority.Low]: 3,
	[Priority.None]: 4,
};

// Priority first (urgent to none), then who entered the queue first, then the task number.
export const byQueueOrder = (a: Entry, b: Entry) =>
	RANK[a.priority] - RANK[b.priority] ||
	a.since - b.since ||
	a.number - b.number ||
	a.key.localeCompare(b.key);

// Why a task cannot start whatever the load is; null when nothing but a free slot is missing.
const stuck = (entry: Entry): string | null => {
	if (entry.held) {
		return HELD;
	}

	if (entry.goalOver) {
		return GOAL_OVER;
	}

	if (entry.failed !== null) {
		return failedText(entry.failed);
	}

	if (entry.archived) {
		return ARCHIVED;
	}

	if (!entry.configured) {
		return NOT_SET_UP;
	}

	if (entry.health === HealthState.BbMissing) {
		return BB_MISSING;
	}

	if (entry.maxRunning === 0) {
		return MANUAL;
	}

	if (entry.blockedBy.length > 0) {
		return blockedText(entry.blockedBy);
	}

	return entry.sameFiles === null ? null : sameFilesText(entry.sameFiles);
};

// A task this pass already starts that is of the same goal and changes the same areas.
const startedAlongside = (entry: Entry, started: readonly Entry[]) =>
	entry.goalId === null
		? undefined
		: started.find(
				(other) =>
					other.goalId === entry.goalId &&
					overlap(entry.touches, other.touches) !== null,
			);

// One verdict per entry, walking the queue in order and taking a slot for each task it starts, so the limits
// hold for the whole pass. A task a person holds has no place in line. Pure: the engine starts what says `start`
// and the board shows the same words.
export const decide = (
	entries: readonly Entry[],
	load: Load,
): Map<string, Verdict> => {
	const verdicts = new Map<string, Verdict>();
	const running = new Map(load.byProject);
	const places = new Map<string, number>();
	const started: Entry[] = [];
	let total = [...running.values()].reduce((sum, count) => sum + count, 0);

	for (const entry of [...entries].sort(byQueueOrder)) {
		if (entry.held) {
			verdicts.set(entry.taskId, {
				position: null,
				reason: HELD,
				start: false,
			});
			continue;
		}

		const position = (places.get(entry.projectId) ?? 0) + 1;
		const own = running.get(entry.projectId) ?? 0;
		const alongside = startedAlongside(entry, started);
		const reason =
			stuck(entry) ??
			(load.maxTotal === 0 ? MANUAL : null) ??
			(alongside ? sameFilesText(alongside.key) : null);

		places.set(entry.projectId, position);

		if (reason !== null) {
			verdicts.set(entry.taskId, { position, reason, start: false });
		} else if (own >= entry.maxRunning) {
			verdicts.set(entry.taskId, {
				position,
				reason: projectFullText(own, entry.maxRunning, entry.prefix),
				start: false,
			});
		} else if (total >= load.maxTotal) {
			verdicts.set(entry.taskId, {
				position,
				reason: totalFullText(total, load.maxTotal),
				start: false,
			});
		} else {
			running.set(entry.projectId, own + 1);
			total += 1;
			started.push(entry);
			verdicts.set(entry.taskId, {
				position,
				reason: STARTS_NEXT,
				start: true,
			});
		}
	}

	return verdicts;
};
