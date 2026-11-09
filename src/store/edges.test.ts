import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";
import { Stage } from "./types.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = (title: string) =>
		store.createTask({ projectId: project.id, title });

	return { store, task };
};

describe("task edges", () => {
	it("lists blockers and dependents, and ignores a repeated edge", () => {
		const { store, task } = setup();
		const [a, b, c] = [task("a"), task("b"), task("c")];

		if (!a || !b || !c) {
			throw new Error("tasks");
		}

		expect(store.addEdge(a.id, b.id)).toBe(true);
		expect(store.addEdge(a.id, b.id)).toBe(false);
		store.addEdge(a.id, c.id);
		store.addEdge(b.id, c.id);

		expect(store.blockersOf(c.id).map((item) => item.title)).toEqual([
			"a",
			"b",
		]);
		expect(store.dependentsOf(a.id).map((item) => item.title)).toEqual([
			"b",
			"c",
		]);
		expect(store.removeEdge(a.id, c.id)).toBe(true);
		expect(store.removeEdge(a.id, c.id)).toBe(false);
	});

	it("refuses an edge that closes a cycle, however long", () => {
		const { store, task } = setup();
		const [a, b, c] = [task("a"), task("b"), task("c")];

		if (!a || !b || !c) {
			throw new Error("tasks");
		}

		store.addEdge(a.id, b.id);
		store.addEdge(b.id, c.id);

		expect(() => store.addEdge(c.id, a.id)).toThrow("cycle");
		expect(() => store.addEdge(a.id, a.id)).toThrow("cycle");
		expect(store.wouldCycle(a.id, c.id)).toBe(false);
	});

	it("drops its edges with the task", () => {
		const { store, task } = setup();
		const [a, b] = [task("a"), task("b")];

		if (!a || !b) {
			throw new Error("tasks");
		}

		store.addEdge(a.id, b.id);
		store.deleteTask(a.id);

		expect(store.blockersOf(b.id)).toEqual([]);
	});

	it("finds tasks that wait for a canceled blocker, only while they have not started", () => {
		const { store, task } = setup();
		const [a, b, c] = [task("a"), task("b"), task("c")];

		if (!a || !b || !c) {
			throw new Error("tasks");
		}

		store.addEdge(a.id, b.id);
		store.addEdge(a.id, c.id);
		store.setStage(a.id, Stage.Canceled);
		store.setStage(c.id, Stage.Building);

		expect(store.strandedBlocks()).toEqual([
			{ taskId: b.id, blockerKey: a.key },
		]);
	});

	it("marks and unmarks autostart", () => {
		const { store, task } = setup();
		const a = task("a");

		store.setAutostart(a.id, true);
		expect(store.autostartTasks().map((item) => item.id)).toEqual([a.id]);
		store.setAutostart(a.id, false);
		expect(store.autostartTasks()).toEqual([]);
	});
});

describe("plan storage", () => {
	it("keeps one task per plan item, however often it is created", () => {
		const { store, task } = setup();
		const epic = task("epic");
		const input = {
			projectId: epic.projectId,
			title: "child",
			description: "d",
			parentTaskId: epic.id,
		};

		const first = store.createPlanChild(epic.id, "a", input);
		const second = store.createPlanChild(epic.id, "a", input);

		expect(second).toBe(first);
		expect(store.planChildId(epic.id, "a")).toBe(first);
		expect(store.planChildId(epic.id, "b")).toBeUndefined();
		expect(store.listTasks()).toHaveLength(2);
		expect(store.getTaskById(first)?.parentTaskId).toBe(epic.id);
	});

	it("saves and lists plans", () => {
		const { store, task } = setup();
		const epic = task("epic");

		store.savePlanData(epic.id, "{}");
		store.savePlanData(epic.id, '{"x":1}');

		expect(store.getPlanData(epic.id)).toBe('{"x":1}');
		expect(store.planEpicIds()).toEqual([epic.id]);
	});
});
