import { afterEach, describe, expect, it, vi } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { NO_TODO_SPEC } from "../../test/fixtures/version-specs.js";
import { ApplyMode, TaskMigration } from "../versions/index.js";
import { applyFlowVersion } from "./apply.js";
import { finishMigration } from "./finish-migration.js";
import { migrateFlow } from "./migrate.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const versioned = () => {
	current = createVersionedEngine();

	return current;
};

const EMPTY = { migrated: [], displaced: [], draining: [], unfinished: [] };

describe("migrateFlow", () => {
	it("changes nothing in a project without versions", async () => {
		const test = versioned();
		await idleTaskIn(test, "todo");
		const call = vi.spyOn(test.fake.core, "call");

		expect(await migrateFlow(test.engine, test.project.id)).toEqual({
			ok: true,
			version: null,
			...EMPTY,
		});
		expect(call).not.toHaveBeenCalled();
	});

	it("leaves a task it already migrated alone, while repin runs and after", async () => {
		const test = versioned();
		const { coreTaskId } = await idleTaskIn(test, "backlog");
		await applyFlowVersion(
			test.engine,
			test.project.id,
			NO_TODO_SPEC,
			ApplyMode.Migrate,
		);
		const counter = liveCore(test, coreTaskId).counter;
		const call = vi.spyOn(test.fake.core, "call");

		expect(await migrateFlow(test.engine, test.project.id)).toEqual({
			ok: true,
			version: 1,
			...EMPTY,
		});
		test.fake.hooks.finish(coreTaskId);
		expect(await migrateFlow(test.engine, test.project.id)).toEqual({
			ok: true,
			version: 1,
			...EMPTY,
		});
		expect(liveCore(test, coreTaskId).counter).toBe(counter);
		expect(call).not.toHaveBeenCalled();
	});

	it("displaces a task pinned to the target but idle in a stage it lacks, and re-syncs the mirror", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "todo");
		const target = addVersion(test, NO_TODO_SPEC);
		const core = liveCore(test, coreTaskId);
		core.data = { ...core.data, flowVersionId: target.id };
		core.lastError = { message: "boom", effectName: "displace" };

		expect(await migrateFlow(test.engine, test.project.id)).toMatchObject({
			displaced: [task.key],
		});
		expect(core.effectName).toBe("displace");
		expect(test.store.taskFlowVersion(task.id)).toBe(target.id);
		expect(test.store.allFlowMigrations()).toEqual([]);
	});

	it("keeps the new intent when that displace throws, and resumes it later", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "todo");
		const target = addVersion(test, NO_TODO_SPEC);
		const core = liveCore(test, coreTaskId);
		core.data = { ...core.data, flowVersionId: target.id };
		test.fake.hooks.onBeforeCall(() => {
			throw new Error("core down");
		});

		expect(await migrateFlow(test.engine, test.project.id)).toMatchObject({
			unfinished: [task.key],
		});
		expect(test.store.flowMigrationOf(task.id)).toMatchObject({
			flowVersionId: target.id,
			expectedCounter: core.counter,
		});

		test.fake.hooks.onBeforeCall(undefined);
		expect(await migrateFlow(test.engine, test.project.id)).toMatchObject(
			EMPTY,
		);
		expect(core.effectName).toBe("displace");
		expect(test.store.flowMigrationOf(task.id)).toBeUndefined();
	});
});

describe("finishMigration", () => {
	it("decides repin or displace from the current stage", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "todo");
		const target = addVersion(test, NO_TODO_SPEC);
		test.store.addFlowMigration(
			task.id,
			target.id,
			liveCore(test, coreTaskId).counter,
		);

		expect(await finishMigration(test.engine, task.id, coreTaskId)).toBe(
			TaskMigration.Displaced,
		);
	});

	it("leaves the intent of an unreadable target", async () => {
		const test = versioned();
		const { task, coreTaskId } = await idleTaskIn(test, "backlog");
		const bad = test.store.addFlowVersion(test.project.id, "{");
		test.store.addFlowMigration(
			task.id,
			bad.id,
			liveCore(test, coreTaskId).counter,
		);

		expect(await finishMigration(test.engine, task.id, coreTaskId)).toBe(
			TaskMigration.Unfinished,
		);
		expect(test.store.flowMigrationOf(task.id)).toBeDefined();
		expect(test.warnings).toEqual([expect.stringContaining("is invalid")]);
	});
});
