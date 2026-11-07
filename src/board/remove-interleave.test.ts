import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion, idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import { NO_TODO_SPEC } from "../../test/fixtures/version-specs.js";
import { migrateFlow } from "../engine/index.js";
import type { MigrateResult } from "../versions/index.js";
import { removeTask } from "./remove.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

describe("removeTask and the project key", () => {
	it("deletes as before while the engine starts in a project without versions", async () => {
		current = createVersionedEngine();
		const board = versionedBoard(current);
		const { task } = await idleTaskIn(current, "backlog");
		board.state.up = false;

		await removeTask(board.ports, task.key, false);

		expect(current.store.getTaskById(task.id)).toBeUndefined();
	});

	it("runs a migration submitted during the delete only after it", async () => {
		current = createVersionedEngine();
		const test = current;
		const board = versionedBoard(test);
		const { task } = await idleTaskIn(test, "building");
		addVersion(test, NO_TODO_SPEC);
		const order: string[] = [];
		let migrated: Promise<MigrateResult> | undefined;
		test.fake.hooks.onBeforeCall(() => {
			migrated ??= migrateFlow(test.engine, test.project.id).then((result) => {
				order.push("migrate");

				return result;
			});
		});

		await removeTask(board.ports, task.key, true);
		order.push("deleted");

		expect(test.store.getTaskById(task.id)).toBeUndefined();
		expect(await migrated).toMatchObject({ ok: true, migrated: [] });
		expect(order).toEqual(["deleted", "migrate"]);
	});

	it("refuses a cancel whose task moved after the check, and keeps the task", async () => {
		current = createVersionedEngine();
		const test = current;
		const board = versionedBoard(test);
		const { task, coreTaskId } = await idleTaskIn(test, "building");
		test.fake.hooks.onBeforeCall(() =>
			test.fake.enter(coreTaskId, "verifying"),
		);

		await expect(removeTask(board.ports, task.key, true)).rejects.toThrow(
			"Gaffer: cancel rejected (stale)",
		);
		expect(test.store.getTaskById(task.id)).toBeDefined();
	});
});
