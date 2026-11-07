import { EffectState } from "gaffer";
import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import { removeTask } from "./remove.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// A task in backlog pinned to an unchanged KANBAN copy, so only the busy rule can refuse it.
const pinnedBacklog = async () => {
	current = createVersionedEngine();
	const test = current;
	addVersion(test, { ...kanban(), name: "copy" });
	const { task, coreTaskId } = await idleTaskIn(test, "backlog");

	return { test, board: versionedBoard(test), task, coreTaskId };
};

describe("removeTask outside the working stages", () => {
	it("keeps a pinned task whose effect runs, even with force", async () => {
		const { test, board, task, coreTaskId } = await pinnedBacklog();
		const core = liveCore(test, coreTaskId);
		core.effectName = "plan";
		core.effectState = EffectState.Running;

		await expect(removeTask(board.ports, "ABC-1", true)).rejects.toThrow(
			"Gaffer: ABC-1 is in stage backlog, whose rules flow version 1 changes; deletion does not handle that yet; cancel it first",
		);
		expect(test.store.getTaskById(task.id)).toBeDefined();
	});

	it("deletes the same task once it is idle", async () => {
		const { test, board, task } = await pinnedBacklog();

		await removeTask(board.ports, "ABC-1", false);

		expect(test.store.getTaskById(task.id)).toBeUndefined();
	});
});
