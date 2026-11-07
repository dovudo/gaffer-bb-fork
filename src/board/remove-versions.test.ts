import { afterEach, describe, expect, it, vi } from "vitest";
import { rawData } from "../../test/fakes/raw-data.js";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { INVESTIGATE_START_SPEC } from "../../test/fixtures/investigate-start.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import {
	BACKLOG_WORK_SPEC,
	NO_TODO_SPEC,
	SECURITY_SPEC,
	SOFT_CANCEL_SPEC,
} from "../../test/fixtures/version-specs.js";
import type { FlowSpec } from "../spec/index.js";
import { CommentKind, LiveStatus } from "../store/index.js";
import { removeTask } from "./remove.js";

// A KANBAN copy whose cancel reads "Drop"; its block stays KANBAN's.
const DROP_SPEC = ((): FlowSpec => {
	const spec = kanban();
	const cancel = spec.effects.cancel;

	return cancel
		? {
				...spec,
				effects: { ...spec.effects, cancel: { ...cancel, label: "Drop" } },
			}
		: spec;
})();

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const setup = async (spec: unknown, stage: string) => {
	current = createVersionedEngine();
	const test = current;
	const board = versionedBoard(test);
	addVersion(test, spec);
	const { task, coreTaskId } = await idleTaskIn(test, stage);
	test.store.attachThread({
		taskId: task.id,
		threadId: "thr-1",
		presetName: "p",
		title: "t",
	});
	test.store.setLiveStatus("thr-1", LiveStatus.Idle);
	const call = vi.spyOn(test.fake.core, "call");
	const kept = () => {
		expect(test.store.getTaskById(task.id)).toBeDefined();
		expect(test.store.listTaskThreads(task.id)).toHaveLength(1);
		expect(test.store.getCoreTask(task.id)?.coreTaskId).toBe(coreTaskId);
		expect(call).not.toHaveBeenCalled();
		expect(board.changes.count).toBe(0);
	};

	return { test, board, task, coreTaskId, call, kept };
};

const changes = (stage: string) =>
	`Gaffer: ABC-1 is in stage ${stage}, whose rules flow version 1 changes; deletion does not handle that yet; cancel it first`;

describe("removeTask under versions", () => {
	it("keeps a task in a stage deletion does not know, with or without force", async () => {
		const { board, kept, test } = await setup(SECURITY_SPEC, "security");
		test.store.setLiveStatus("thr-1", LiveStatus.Working);

		for (const force of [false, true]) {
			await expect(removeTask(board.ports, "ABC-1", force)).rejects.toThrow(
				"Gaffer: ABC-1 is in stage security, which deletion does not handle yet; cancel it first",
			);
		}

		kept();
	});

	it("keeps a task whose pinned stage runs other work or cancels otherwise", async () => {
		const backlog = await setup(BACKLOG_WORK_SPEC, "backlog");
		liveCore(backlog.test, backlog.coreTaskId).effectName = "claim";
		await expect(
			removeTask(backlog.board.ports, "ABC-1", true),
		).rejects.toThrow(changes("backlog"));
		backlog.kept();
		backlog.test.reset();

		const soft = await setup(SOFT_CANCEL_SPEC, "building");
		await expect(removeTask(soft.board.ports, "ABC-1", true)).rejects.toThrow(
			changes("building"),
		);
		soft.kept();
	});

	it("keeps a pinned task outside the working stages while its effect or thread runs", async () => {
		const { board, kept, test, coreTaskId } = await setup(
			INVESTIGATE_START_SPEC,
			"backlog",
		);
		liveCore(test, coreTaskId).effectName = "start";

		for (const force of [false, true]) {
			await expect(removeTask(board.ports, "ABC-1", force)).rejects.toThrow(
				changes("backlog"),
			);
		}

		liveCore(test, coreTaskId).effectName = null;
		test.store.setLiveStatus("thr-1", LiveStatus.Working);
		await expect(removeTask(board.ports, "ABC-1", false)).rejects.toThrow(
			changes("backlog"),
		);
		kept();
	});

	it("keeps a task of a versioned project while the engine or its core task is missing", async () => {
		const { board, kept, test, task } = await setup(NO_TODO_SPEC, "backlog");
		const starting = "Gaffer engine is starting; try again in a moment";
		board.state.up = false;

		await expect(removeTask(board.ports, "ABC-1", false)).rejects.toThrow(
			starting,
		);

		board.state.up = true;
		const fresh = test.addTask("no core yet");
		await expect(removeTask(board.ports, "ABC-2", false)).rejects.toThrow(
			starting,
		);
		expect(test.store.getTaskById(fresh.id)).toBeDefined();
		expect(test.store.getTaskById(task.id)).toBeDefined();
		kept();
	});

	it("refuses a malformed pin", async () => {
		const { board, kept, test, task, coreTaskId } = await setup(
			NO_TODO_SPEC,
			"backlog",
		);
		liveCore(test, coreTaskId).data = rawData({
			taskId: task.id,
			flowVersionId: 0,
		});

		await expect(removeTask(board.ports, "ABC-1", true)).rejects.toThrow(
			"malformed flow version pin: 0",
		);
		kept();
	});

	it("asks for force in needs_human as the built-in rules do", async () => {
		const { board, kept } = await setup(NO_TODO_SPEC, "needs_human");

		await expect(removeTask(board.ports, "ABC-1", false)).rejects.toThrow(
			"Gaffer is working on this task; stop it first, or delete with force",
		);
		kept();
	});

	it("notes a forced cancel with the pinned label", async () => {
		const { board, test, task } = await setup(DROP_SPEC, "needs_human");
		const notes = vi.spyOn(test.store, "addComment");

		await removeTask(board.ports, "ABC-1", true);

		expect(test.store.getTaskById(task.id)).toBeUndefined();
		expect(notes.mock.calls.map(([comment]) => comment)).toEqual([
			expect.objectContaining({
				kind: CommentKind.System,
				body: "Drop by You",
			}),
		]);
	});

	it("deletes once a refused task is canceled", async () => {
		const { board, test, task, coreTaskId } = await setup(
			SECURITY_SPEC,
			"security",
		);
		test.fake.enter(coreTaskId, "canceled");

		await removeTask(board.ports, "ABC-1", false);

		expect(test.store.getTaskById(task.id)).toBeUndefined();
		expect(board.changes.count).toBe(1);
	});
});
