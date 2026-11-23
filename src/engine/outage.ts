import type { Task } from "gaffer";
import { type BoardData, FLOW_NAME, StageName } from "../flow/index.js";
import { CommentKind } from "../store/index.js";
import { type AutoRetry, outageRetry } from "../ui/needs-you-ask.js";
import { callUnlocked } from "./call.js";
import { legacyLinkStop } from "./machine-legacy.js";
import { slotFree } from "./slot.js";
import type { Engine } from "./types.js";

// An outage (no model available, the server disconnected, a crashed effect) parks a task in needs_human although
// the task itself is fine. Gaffer repeats the stopped step by itself, after a pause, a few times; only then does
// the task wait for a person.
export const OUTAGE_DELAY_MS = 2 * 60_000;
export const MAX_OUTAGE_RETRIES = 3;

// When each parked task was first seen (by its counter, so a new stop starts a new pause) and how many retries
// it had since the plugin started. A restart forgets both: at most MAX_OUTAGE_RETRIES more per start.
export type OutageState = {
	seen: Map<string, { counter: number; at: number }>;
	retries: Map<string, number>;
};

export const outageState = (): OutageState => ({
	seen: new Map(),
	retries: new Map(),
});

// The retry the next pass plans for a parked task, for the task's card; null until a pass has seen this stop.
export const outageNext = (
	state: OutageState,
	taskId: string,
	counter: number,
): AutoRetry | null => {
	const seen = state.seen.get(taskId);

	if (!seen || seen.counter !== counter) {
		return null;
	}

	const done = state.retries.get(taskId) ?? 0;

	return done >= MAX_OUTAGE_RETRIES
		? { at: null, attempt: done, of: MAX_OUTAGE_RETRIES }
		: {
				at: seen.at + OUTAGE_DELAY_MS,
				attempt: done + 1,
				of: MAX_OUTAGE_RETRIES,
			};
};

const actionsOf = (engine: Engine, core: Task<BoardData>) => {
	const pinned = engine.versions.pinned.ofTask(core);

	return pinned.ok ? (pinned.spec.stages[core.stageName]?.actions ?? []) : [];
};

const retryOne = (
	engine: Engine,
	projectId: string,
	taskId: string,
	core: Task<BoardData>,
	effect: string,
) =>
	engine.versions.serialize(projectId, async () => {
		const fresh = await engine.core.getTask(core.id);

		if (
			!fresh ||
			fresh.stageName !== core.stageName ||
			fresh.effectName ||
			fresh.counter !== core.counter
		) {
			return false;
		}

		const result = await callUnlocked(engine, taskId, effect, fresh.counter);

		return result.ok;
	});

// One pass, run by the projection with the core tasks it just read.
export const watchOutages = async (
	engine: Engine,
	state: OutageState,
	cores: Task<BoardData>[],
	now: number,
) => {
	const parked = new Set<string>();

	for (const core of cores) {
		const link = engine.store.findByCoreTask(core.id);
		const task = link && engine.store.getTaskById(link.taskId);
		const actions = actionsOf(engine, core);
		const retry = outageRetry(core.data.reason ?? "", actions);

		if (
			core.flowName !== FLOW_NAME ||
			!task ||
			core.stageName !== StageName.NeedsHuman ||
			core.effectName ||
			!retry ||
			!actions.includes(retry.effect) ||
			// A lost link is the machine watcher's (ADR 0087), not a retry of a few.
			core.data.machineWait ||
			legacyLinkStop(core.data.reason ?? "")
		) {
			continue;
		}

		parked.add(task.id);

		const seen = state.seen.get(task.id);

		if (!seen || seen.counter !== core.counter) {
			state.seen.set(task.id, { counter: core.counter, at: now });
			continue;
		}

		const done = state.retries.get(task.id) ?? 0;

		// The retry waits for a free slot of the project and is not counted meanwhile (ADR 0088).
		if (
			now - seen.at < OUTAGE_DELAY_MS ||
			done >= MAX_OUTAGE_RETRIES ||
			!(await slotFree(engine, task.projectId))
		) {
			continue;
		}

		state.retries.set(task.id, done + 1);

		const ok = await retryOne(
			engine,
			task.projectId,
			task.id,
			core,
			retry.effect,
		).catch((error) => {
			engine.onError(error);

			return false;
		});

		if (ok) {
			engine.store.addComment({
				taskId: task.id,
				kind: CommentKind.System,
				authorName: "Gaffer",
				body: `Gaffer: the ${retry.step} stopped on a connection or service failure; retried it by itself (${done + 1} of ${MAX_OUTAGE_RETRIES}).`,
			});
		}
	}

	for (const taskId of state.seen.keys()) {
		if (!parked.has(taskId)) {
			state.seen.delete(taskId);
		}
	}
};
