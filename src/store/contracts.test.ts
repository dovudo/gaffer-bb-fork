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

describe("task contracts in the store", () => {
	it("keeps a body per task and stamps approval only when asked", () => {
		const { store, task } = setup();

		expect(store.getContractData(task.id)).toBeUndefined();

		store.saveContractData(task.id, '{"a":1}', false);
		expect(store.getContractData(task.id)).toMatchObject({
			body: '{"a":1}',
			approvedAt: null,
		});

		store.saveContractData(task.id, '{"a":2}', true);
		const approved = store.getContractData(task.id);

		expect(approved?.body).toBe('{"a":2}');
		expect(approved?.approvedAt).not.toBeNull();

		// A write that does not approve keeps the approval time.
		store.saveContractData(task.id, '{"a":3}', false);
		expect(store.getContractData(task.id)).toMatchObject({
			body: '{"a":3}',
			approvedAt: approved?.approvedAt,
		});
	});

	it("adds a first contract once and never overwrites one", () => {
		const { store, task } = setup();

		expect(store.addContractData(task.id, "first")).toBe(true);
		expect(store.addContractData(task.id, "second")).toBe(false);
		expect(store.getContractData(task.id)?.body).toBe("first");
		expect(store.getContractData(task.id)?.approvedAt).not.toBeNull();
	});

	it("goes away with its task", () => {
		const { store, task } = setup();

		store.addContractData(task.id, "x");
		store.deleteTask(task.id);

		expect(store.getContractData(task.id)).toBeUndefined();
	});
});
