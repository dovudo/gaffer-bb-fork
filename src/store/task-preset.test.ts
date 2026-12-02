import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { createStore } from "./index.js";
import { migrations } from "./sql.js";
import { taskPresetMigrations } from "./sql-migrations-task-preset.js";
import { openStore } from "./test-db.js";

describe("task preset override", () => {
	it("leaves a task created before the migration on its project's preset", () => {
		const db = new Database(":memory:");
		const before = migrations.length - taskPresetMigrations.length;

		for (const statement of migrations.slice(0, before)) {
			db.exec(statement);
		}

		db.prepare(
			"INSERT INTO projects (id, prefix, name, created_at) VALUES ('p1', 'OLD', 'Old', 'now')",
		).run();
		db.prepare(
			"INSERT INTO tasks (id, project_id, number, title, position, created_at, updated_at) VALUES ('t1', 'p1', 1, 'kept', 1, 'now', 'now')",
		).run();

		for (const statement of migrations.slice(before)) {
			db.exec(statement);
		}

		expect(createStore(db).taskPresetOverride("t1")).toBeNull();
	});

	it("keeps the preset a task was created with; none is null", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "ABC", name: "Abc" });
		const own = store.createTask({
			projectId: project.id,
			title: "own",
			presetOverride: "haiku-builder",
		});
		const plain = store.createTask({ projectId: project.id, title: "plain" });

		expect(store.taskPresetOverride(own.id)).toBe("haiku-builder");
		expect(store.taskPresetOverride(plain.id)).toBeNull();
		expect(store.taskPresetOverride("missing")).toBeNull();
	});

	it("keeps the preset an interview was started with", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "ABC", name: "Abc" });

		store.createIntakeSession({
			id: "int_1",
			projectId: project.id,
			status: "interviewing",
			text: "x",
			presetOverride: "haiku-builder",
		});
		store.createIntakeSession({
			id: "int_2",
			projectId: project.id,
			status: "interviewing",
			text: "y",
		});

		expect(store.getIntakeSession("int_1")?.presetOverride).toBe(
			"haiku-builder",
		);
		expect(store.getIntakeSession("int_2")?.presetOverride).toBeNull();
	});
});
