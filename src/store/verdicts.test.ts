import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });

	return {
		store,
		task: store.createTask({ projectId: project.id, title: "t" }),
	};
};

describe("evaluator verdicts in the store", () => {
	it("has nothing until the task waits on a thread", () => {
		const { store, task } = setup();

		expect(store.getVerdictData(task.id)).toBeUndefined();
		expect(store.saveVerdictBody(task.id, "thr-1", "{}")).toBe(false);
	});

	it("keeps a verdict only from the thread the task waits on", () => {
		const { store, task } = setup();

		store.armVerdict(task.id, "thr-1", "{}");
		expect(store.getVerdictData(task.id)).toEqual({
			threadId: "thr-1",
			context: "{}",
			body: null,
		});
		expect(store.saveVerdictBody(task.id, "thr-2", '{"x":1}')).toBe(false);
		expect(store.saveVerdictBody(task.id, "thr-1", '{"x":1}')).toBe(true);
		expect(store.getVerdictData(task.id)?.body).toBe('{"x":1}');
	});

	it("forgets the earlier thread and its verdict when the task waits on another", () => {
		const { store, task } = setup();

		store.armVerdict(task.id, "thr-1", "{}");
		store.saveVerdictBody(task.id, "thr-1", '{"x":1}');
		store.armVerdict(task.id, "thr-2", "{}");

		expect(store.getVerdictData(task.id)).toEqual({
			threadId: "thr-2",
			context: "{}",
			body: null,
		});
		expect(store.saveVerdictBody(task.id, "thr-1", "{}")).toBe(false);
	});

	it("clears the row", () => {
		const { store, task } = setup();

		store.armVerdict(task.id, "thr-1", "{}");
		store.clearVerdict(task.id);

		expect(store.getVerdictData(task.id)).toBeUndefined();
	});
});
