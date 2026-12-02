import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { createStore } from "./index.js";
import { migrations } from "./sql.js";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const other = store.createProject({ prefix: "XYZ", name: "Other" });

	return { store, project, other };
};

describe("flow versions", () => {
	it("numbers versions per project and keeps the spec text", () => {
		const { store, project, other } = setup();
		const first = store.addFlowVersion(project.id, '{"a":1}');
		const elsewhere = store.addFlowVersion(other.id, "{}");
		const second = store.addFlowVersion(project.id, ' {"b": 2} ');

		expect(first).toMatchObject({ projectId: project.id, version: 1 });
		expect(elsewhere.version).toBe(1);
		expect(second).toMatchObject({ version: 2, spec: ' {"b": 2} ' });
		expect(store.getFlowVersion(second.id)).toEqual(second);
		expect(store.listFlowVersions(project.id)).toEqual([first, second]);
		expect(store.allFlowVersions()).toEqual([first, elsewhere, second]);
		expect(store.latestFlowVersion(project.id)).toEqual(second);
	});

	it("has no latest version before the first and refuses an unknown project", () => {
		const { store, project } = setup();

		expect(store.latestFlowVersion(project.id)).toBeUndefined();
		expect(store.getFlowVersion(99)).toBeUndefined();
		expect(() => store.addFlowVersion("missing", "{}")).toThrow(
			"Project not found: missing",
		);
		expect(store.allFlowVersions()).toEqual([]);
	});

	it("goes with its project, together with the project's pinned tasks", () => {
		const { store, project } = setup();
		store.addFlowVersion(project.id, "{}");
		store.createTask({ projectId: project.id, title: "pinned" });

		expect(store.deleteProject(project.id)).toBe(true);
		expect(store.allFlowVersions()).toEqual([]);
	});

	it("upgrades a database migrated up to the settings table", () => {
		const db = new Database(":memory:");

		for (const statement of migrations.slice(0, 9)) {
			db.exec(statement);
		}

		// Raw rows: the store only knows the newest schema (it reads archived_at).
		db.prepare(
			"INSERT INTO projects (id, prefix, name, created_at) VALUES ('p1', 'OLD', 'Old', 'now')",
		).run();
		db.prepare(
			"INSERT INTO tasks (id, project_id, number, title, position, created_at, updated_at) VALUES ('t1', 'p1', 1, 'kept', 1, 'now', 'now')",
		).run();

		for (const statement of migrations.slice(9)) {
			db.exec(statement);
		}

		const store = createStore(db);

		// 12 base migrations, 1 for token accounting (id 12), 4 for the planner (ids 13-16), 1 for pending replies (id 17), 1 for task contracts (id 18), 1 for evaluator verdicts (id 19), 1 for interview sessions (id 20), 1 for the owner question queue (id 21), 1 for archived projects (id 22), 1 for stage visits (id 23), 1 for the owner questions' options (id 24), 1 for the owner briefs (id 25), 1 for triage marks and proposals (id 26), 1 for the Hermes mirror (id 27), 1 for the Hermes review last mirrored (id 28), 1 for the stop of a brief (id 29), 1 for tidied threads (id 30), 1 for the Sync boards items (id 31), 1 for goal branches and pull request statuses (id 32), 1 for the owner's rules (id 33), 1 for the files of a task (id 34), 1 for the backlog review (id 35), 1 for the review return notices (id 36), 2 for the task presets (ids 37-38).
		expect(migrations).toHaveLength(39);
		expect(store.getTaskById("t1")?.title).toBe("kept");
		expect(store.taskFlowVersion("t1")).toBeNull();
		expect(store.flowMigrationOf("t1")).toBeUndefined();
	});
});
