import { startActionOf, waitingOn } from "../deps/index.js";
import { StageName } from "../flow/index.js";
import { goalHoldOf } from "../goal-budget/index.js";
import { PlanStatus, readRecord, updateRecord } from "../plan/index.js";
import { CommentKind, Stage } from "../store/index.js";
import { InternalEffect } from "../versions/index.js";
import { CHANGED_CHANNEL, callEffect } from "./call.js";
import { ensureCoreTask } from "./create.js";
import { publishesGoal } from "./goal-publishes.js";
import { sameFilesHold } from "./same-files-hold.js";
import { joinQueue } from "./schedule-queue.js";
import type { Engine } from "./types.js";
import type { CallResult } from "./types-state.js";

// Stages a task can wait in before it starts work.
const UNSTARTED: string[] = [StageName.Backlog, StageName.Todo];

// The effect that closes a goal when all its tasks are done; a flow that has no such action leaves the goal open.
export const EPIC_DONE = "epicDone";

const say = (engine: Engine, taskId: string, body: string) =>
	engine.store.addComment({
		taskId,
		kind: CommentKind.System,
		authorName: "Gaffer",
		body,
	});

// A task that waits for a blocker that was canceled can never start by itself: a person decides.
const park = async (engine: Engine, taskId: string, keys: string[]) => {
	const task = engine.store.getTaskById(taskId);

	if (!task) {
		return;
	}

	const reason =
		keys.length === 1
			? `dependency ${keys[0]} was cancelled`
			: `dependencies ${keys.join(", ")} were cancelled`;

	await engine.versions.serialize(task.projectId, async () => {
		const coreTaskId = await ensureCoreTask(engine, taskId);
		const core = await engine.core.getTask(coreTaskId);

		if (!core || !UNSTARTED.includes(core.stageName) || core.effectName) {
			return;
		}

		await engine.core.update(coreTaskId, (latest) => ({ ...latest, reason }));
		const answer = await engine.core.call(coreTaskId, InternalEffect.Block, {
			expectedCounter: core.counter,
			requestId: `block:${taskId}:${core.counter}`,
		});

		if (answer.ok) {
			engine.store.setAutostart(taskId, false);
			say(
				engine,
				taskId,
				`Gaffer: ${reason}; the task is waiting for your decision`,
			);
			engine.publish(CHANGED_CHANNEL, {});
		}
	});
};

const parkStranded = async (engine: Engine) => {
	const byTask = new Map<string, string[]>();

	for (const { taskId, blockerKey } of engine.store.strandedBlocks()) {
		byTask.set(taskId, [...(byTask.get(taskId) ?? []), blockerKey]);
	}

	for (const [taskId, keys] of byTask) {
		await park(engine, taskId, keys).catch(engine.onError);
	}
};

// Starts a marked task (of a project that is not archived) once every blocker is done, through the task's own start action (so the gate, the
// pin and the counter fence apply). The mark is cleared when the start is accepted, or when the task has
// started some other way; a start that is refused is tried again on the next pass.
const startReady = async (engine: Engine, warned: Set<string>) => {
	const goalHold = goalHoldOf(engine.store);

	for (const task of engine.store.autostartTasks()) {
		// An archived project starts nothing by itself; its mark stays, so unarchive resumes the chain.
		if (engine.store.getProject(task.projectId)?.archivedAt) {
			continue;
		}

		const coreTaskId = await ensureCoreTask(engine, task.id);
		const core = await engine.core.getTask(coreTaskId);

		if (!core) {
			continue;
		}

		if (!UNSTARTED.includes(core.stageName)) {
			engine.store.setAutostart(task.id, false);
			continue;
		}

		// A canceled goal stops the rest of its plan: its tasks keep their place in the backlog, a person decides.
		const goal = task.parentTaskId
			? engine.store.getTaskById(task.parentTaskId)
			: undefined;

		if (goal?.stage === Stage.Canceled) {
			engine.store.setAutostart(task.id, false);
			say(
				engine,
				task.id,
				`Gaffer: goal ${goal.key} was cancelled, autostart removed`,
			);
			continue;
		}

		// A goal over its token budget starts nothing until the owner answers (ADR 0076); the mark stays.
		if (goalHold(task)) {
			continue;
		}

		const pinned = engine.versions.pinned.ofTask(core);
		const action = pinned.ok && startActionOf(pinned.spec, core.stageName);

		if (
			core.effectName ||
			waitingOn(engine.store, task.id).keys.length > 0 ||
			!action
		) {
			continue;
		}

		// With the queue on, the task joins it and waits for a slot like any other (ADR 0065).
		const joined = pinned.ok
			? await joinQueue(engine, task, core, pinned.spec)
			: null;

		if (joined === "queued") {
			engine.store.setAutostart(task.id, false);
			say(
				engine,
				task.id,
				"Gaffer: dependencies are done, the task waits in the queue for a free slot",
			);
			continue;
		}

		if (joined === null && (await sameFilesHold(engine, task, warned))) {
			continue;
		}

		const result: CallResult =
			joined === null
				? await callEffect(engine, task.id, action, core.counter)
				: { ok: false, reason: joined };

		if (result.ok) {
			engine.store.setAutostart(task.id, false);
			say(
				engine,
				task.id,
				"Gaffer: dependencies are done, the task has started",
			);
		} else if (!result.reason.includes("stale") && !warned.has(task.key)) {
			warned.add(task.key);
			engine.onError(new Error(`autostart ${task.key}: ${result.reason}`));
		}
	}
};

// A goal whose tasks are all done (canceled ones do not count) is closed by its own action; a published goal
// (ADR 0075) waits for its pull request instead, and the goal watch closes it once that is merged.
const finishEpics = async (engine: Engine) => {
	for (const epicId of engine.store.planEpicIds()) {
		const epic = engine.store.getTaskById(epicId);
		const record = epic && readRecord(engine.store, epicId);

		if (!epic || record?.status !== PlanStatus.Approved) {
			continue;
		}

		const children = engine.store
			.listTasks({ projectId: epic.projectId })
			.filter(
				(task) => task.parentTaskId === epicId && task.stage !== Stage.Canceled,
			);
		const closed = epic.stage === Stage.Done || epic.stage === Stage.Canceled;
		const finished =
			children.length > 0 &&
			children.every((task) => task.stage === Stage.Done);

		if (
			closed ||
			(finished &&
				!publishesGoal(engine, epicId) &&
				(await callEffect(engine, epicId, EPIC_DONE)).ok)
		) {
			updateRecord(engine.store, epicId, (current) => ({
				...current,
				status: PlanStatus.Finished,
			}));
		}
	}
};

// One pass of the dependency rules, run by the projection after the store has followed the core:
// park what waits for a canceled blocker, start what is ready, close finished goals. Level-triggered
// (it reads durable state, never an event), so a restart loses nothing and a repeat does nothing.
export const scheduleDependencies = async (
	engine: Engine,
	warned: Set<string>,
) => {
	await parkStranded(engine);
	await startReady(engine, warned);
	await finishEpics(engine);
};
