import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

describe("comments", () => {
	it("adds and lists comments in order", () => {
		const store = openStore();
		const project = store.createProject({ prefix: "GAF", name: "x" });
		const task = store.createTask({ projectId: project.id, title: "a" });
		const first = store.addComment({
			taskId: task.id,
			kind: "agent",
			authorName: "bot",
			threadId: "thr_1",
			body: "one",
		});

		store.addComment({
			taskId: task.id,
			kind: "system",
			authorName: "gaffer",
			body: "two",
		});

		expect(first).toMatchObject({ kind: "agent", threadId: "thr_1" });
		expect(store.listComments(task.id).map((c) => c.body)).toEqual([
			"one",
			"two",
		]);
		expect(store.listComments(task.id)[1]?.threadId).toBeNull();
	});

	it("rejects bad kinds, empty bodies and unknown tasks", () => {
		const store = openStore();
		const base = { authorName: "me", body: "x" };

		expect(() =>
			store.addComment({ ...base, taskId: "t", kind: "robot" }),
		).toThrow();
		expect(() =>
			store.addComment({ ...base, taskId: "t", kind: "user", body: "" }),
		).toThrow();
		expect(() =>
			store.addComment({ ...base, taskId: "missing", kind: "user" }),
		).toThrow();
	});
});
