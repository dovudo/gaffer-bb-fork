import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "HRM", name: "Hermes" });
	const task = store.createTask({ projectId: project.id, title: "t" });

	return { store, task };
};

describe("hermes links", () => {
	it("keeps one task per session and finds it both ways", () => {
		const { store, task } = setup();

		store.linkHermes({ sessionId: "s1", taskId: task.id, item: "{}", now: 5 });

		expect(store.hermesBySession("s1")).toMatchObject({
			taskId: task.id,
			missing: false,
			actedAt: null,
			error: null,
		});
		expect(store.hermesByTask(task.id)?.sessionId).toBe("s1");
		expect(() =>
			store.linkHermes({
				sessionId: "s1",
				taskId: task.id,
				item: "{}",
				now: 6,
			}),
		).toThrow();
	});

	it("marks a card missing until the review shows it again", () => {
		const { store, task } = setup();

		store.linkHermes({ sessionId: "s1", taskId: task.id, item: "{}", now: 5 });
		store.setHermesMissing("s1", 6);
		expect(store.hermesBySession("s1")?.missing).toBe(true);

		store.setHermesItem("s1", '{"a":1}', 7);
		expect(store.hermesBySession("s1")).toMatchObject({
			item: '{"a":1}',
			missing: false,
			updatedAt: 7,
		});
	});

	it("records the owner's last action and its refusal", () => {
		const { store, task } = setup();

		store.linkHermes({ sessionId: "s1", taskId: task.id, item: "{}", now: 5 });
		store.setHermesError("s1", "refused", 8);
		expect(store.hermesBySession("s1")).toMatchObject({
			actedAt: null,
			error: "refused",
		});

		store.setHermesActed("s1", 9);
		expect(store.hermesBySession("s1")).toMatchObject({
			actedAt: 9,
			error: null,
		});
		expect(store.listHermes()).toHaveLength(1);
	});

	it("goes with its task", () => {
		const { store, task } = setup();

		store.linkHermes({ sessionId: "s1", taskId: task.id, item: "{}", now: 5 });
		store.deleteTask(task.id);

		expect(store.listHermes()).toEqual([]);
	});
});

describe("the last Hermes review mirrored", () => {
	it("is none at first, then the one set last", () => {
		const { store } = setup();

		expect(store.hermesMirroredAt()).toBeNull();
		store.setHermesMirroredAt(980_000);
		store.setHermesMirroredAt(990_000);
		expect(store.hermesMirroredAt()).toBe(990_000);
	});
});
