import { describe, expect, it } from "vitest";
import { QuestionSource } from "./owner-questions.js";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "t" });
	const other = store.createTask({ projectId: project.id, title: "other" });

	return { store, task, other };
};

const ask = (
	store: ReturnType<typeof setup>["store"],
	taskId: string,
	over: Partial<Parameters<typeof store.addOwnerQuestion>[0]> = {},
) =>
	store.addOwnerQuestion({
		taskId,
		question: "Which region?",
		blocking: false,
		source: QuestionSource.Builder,
		at: "2026-03-10T12:00:00.000Z",
		...over,
	});

describe("owner questions in the store", () => {
	it("records a question open, with who asked and whether it blocks", () => {
		const { store, task } = setup();
		const first = ask(store, task.id);
		const second = ask(store, task.id, {
			blocking: true,
			source: QuestionSource.Evaluator,
		});

		expect(first).toEqual({
			id: first.id,
			taskId: task.id,
			question: "Which region?",
			blocking: false,
			answer: null,
			askedAt: "2026-03-10T12:00:00.000Z",
			answeredAt: null,
			source: "builder",
		});
		expect(second.id).toBeGreaterThan(first.id);
		expect(second).toMatchObject({ blocking: true, source: "evaluator" });
	});

	it("lists a task's questions oldest first and no other task's", () => {
		const { store, task, other } = setup();
		const a = ask(store, task.id, { question: "a" });

		ask(store, other.id, { question: "elsewhere" });

		const b = ask(store, task.id, { question: "b" });

		expect(store.listOwnerQuestions(task.id).map((q) => q.id)).toEqual([
			a.id,
			b.id,
		]);
		expect(store.getOwnerQuestion(9999)).toBeUndefined();
	});

	it("writes an answer once", () => {
		const { store, task } = setup();
		const q = ask(store, task.id);

		expect(
			store.answerOwnerQuestion(q.id, "eu-west", "2026-03-10T13:00:00.000Z"),
		).toBe(true);
		expect(store.answerOwnerQuestion(q.id, "us-east")).toBe(false);
		expect(store.getOwnerQuestion(q.id)).toMatchObject({
			answer: "eu-west",
			answeredAt: "2026-03-10T13:00:00.000Z",
		});
		expect(store.answerOwnerQuestion(4242, "x")).toBe(false);
	});

	it("closes only the open blocking questions of the task for a flow answer", () => {
		const { store, task, other } = setup();
		const blocking = ask(store, task.id, { blocking: true });
		const loose = ask(store, task.id);
		const theirs = ask(store, other.id, { blocking: true });
		const done = ask(store, task.id, { blocking: true });

		store.answerOwnerQuestion(done.id, "earlier");

		expect(store.answerOpenBlocking(task.id, "go on")).toBe(1);
		expect(store.getOwnerQuestion(blocking.id)?.answer).toBe("go on");
		expect(store.getOwnerQuestion(done.id)?.answer).toBe("earlier");
		expect(store.getOwnerQuestion(loose.id)?.answer).toBeNull();
		expect(store.getOwnerQuestion(theirs.id)?.answer).toBeNull();
	});

	it("lists every open question with its task's key, and not the answered ones", () => {
		const { store, task, other } = setup();
		const a = ask(store, task.id);
		const b = ask(store, other.id, { blocking: true });

		store.answerOwnerQuestion(a.id, "yes");

		expect(store.listOpenQuestions()).toEqual([
			expect.objectContaining({ id: b.id, key: "ABC-2", blocking: true }),
		]);
	});

	it("goes with its task", () => {
		const { store, task } = setup();

		ask(store, task.id);
		store.deleteTask(task.id);

		expect(store.listOpenQuestions()).toEqual([]);
	});
});
