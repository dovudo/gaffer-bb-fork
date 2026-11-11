import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "t" });

	return { store, task, project };
};

describe("stage visits", () => {
	it("opens a visit, closes it on the next stage and ignores a repeat", () => {
		const { store, task } = setup();
		const at = (stage: string, time: number) =>
			store.recordStageVisit({ taskId: task.id, stage, lane: "x", at: time });

		expect(at("todo", 10)).toBe(true);
		expect(at("todo", 20)).toBe(false);
		expect(at("working", 30)).toBe(true);

		expect(
			store
				.listStageVisits({ since: 0 })
				.map((v) => [v.stage, v.enteredAt, v.leftAt]),
		).toEqual([
			["todo", 10, 30],
			["working", 30, null],
		]);
	});

	it("lists open visits and visits that ended in the window, of one project", () => {
		const { store, task, project } = setup();
		const other = store.createProject({ prefix: "OTH", name: "Other" });
		const second = store.createTask({ projectId: other.id, title: "o" });
		const rec = (taskId: string, stage: string, time: number) =>
			store.recordStageVisit({ taskId, stage, lane: "x", at: time });

		rec(task.id, "a", 1);
		rec(task.id, "b", 5);
		rec(second.id, "a", 6);

		expect(store.listStageVisits({ since: 3 }).map((v) => v.stage)).toEqual([
			"a",
			"b",
			"a",
		]);
		expect(store.listStageVisits({ since: 6 }).map((v) => v.stage)).toEqual([
			"b",
			"a",
		]);
		expect(
			store
				.listStageVisits({ since: 0, projectId: project.id })
				.map((v) => v.prefix),
		).toEqual(["ABC", "ABC"]);
	});
});
