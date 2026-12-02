import { describe, expect, it } from "vitest";
import { createTestEngine } from "../../test/fakes/engine.js";
import { StageName } from "../flow/index.js";
import { ensureCoreTask } from "./create.js";
import { createProjection } from "./projection.js";

const changes = (published: { channel: string }[]) =>
	published.filter((event) => event.channel === "gaffer-changed").length;

describe("projection pass", () => {
	it("creates core tasks for unmapped tasks", async () => {
		const { engine, fake, store, addTask } = createTestEngine();
		const task = addTask("One");

		await createProjection(engine)();

		expect(fake.tasks.size).toBe(1);
		expect(store.getCoreTask(task.id)).toBeDefined();
	});

	it("reports a task that fails to get a core task and still projects the others", async () => {
		const { engine, fake, store, errors, addTask } = createTestEngine();
		const first = addTask("One");
		const second = addTask("Two");
		const create = engine.core.create;
		engine.core.create = async (definition, stage, data, options) => {
			if (data.taskId === first.id) {
				throw new Error("boom");
			}

			return create(definition, stage, data, options);
		};

		await createProjection(engine)();

		expect(errors).toHaveLength(1);
		expect(store.getCoreTask(first.id)).toBeUndefined();
		expect(store.getCoreTask(second.id)).toBeDefined();
		expect(fake.tasks.size).toBe(1);
	});

	it("writes a stage change and its comment once", async () => {
		const { engine, fake, store, addTask } = createTestEngine();
		const task = addTask("One");
		const pass = createProjection(engine);
		const coreTaskId = await ensureCoreTask(engine, task.id);

		await pass();
		fake.enter(coreTaskId, StageName.Todo);
		await pass();
		await pass();

		expect(store.getTaskById(task.id)?.stage).toBe("todo");
		expect(store.listComments(task.id).map((item) => item.body)).toEqual([
			"Gaffer: stage todo",
		]);
		expect(store.listComments(task.id)[0]).toMatchObject({
			kind: "system",
			authorName: "Gaffer",
		});
	});

	it("publishes gaffer-changed once per change", async () => {
		const { engine, fake, addTask, published } = createTestEngine();
		const task = addTask("One");
		const pass = createProjection(engine);
		const coreTaskId = await ensureCoreTask(engine, task.id);

		await pass();
		await pass();
		expect(changes(published)).toBe(1);

		fake.enter(coreTaskId, StageName.Todo);
		await pass();
		await pass();
		expect(changes(published)).toBe(2);
	});

	it("toasts a move into review, needs_human or done, but not the first look", async () => {
		const { engine, fake, addTask, published } = createTestEngine();
		const task = addTask("One");
		const pass = createProjection(engine);
		const coreTaskId = await ensureCoreTask(engine, task.id);
		fake.enter(coreTaskId, StageName.Review);

		await pass();
		expect(
			published.some((event) => event.channel === "gaffer-task-status"),
		).toBe(false);

		fake.enter(coreTaskId, StageName.Todo);
		await pass();
		fake.enter(coreTaskId, StageName.Done);
		await pass();

		expect(
			published.filter((event) => event.channel === "gaffer-task-status"),
		).toEqual([
			{
				channel: "gaffer-task-status",
				payload: {
					key: "ABC-1",
					title: "One",
					status: "done",
					attention: false,
					review: false,
				},
			},
		]);

		// A stage that waits on a person carries `attention`; a Review stage also `review`, so the page stays quiet
		// for it (ADR 0082).
		fake.enter(coreTaskId, StageName.Review);
		await pass();

		expect(
			published
				.filter((event) => event.channel === "gaffer-task-status")
				.at(-1),
		).toEqual({
			channel: "gaffer-task-status",
			payload: {
				key: "ABC-1",
				title: "One",
				status: "review",
				attention: true,
				review: true,
			},
		});
	});

	it("ignores core tasks of other flows and unlinked ones", async () => {
		const { engine, fake, addTask } = createTestEngine();
		addTask("One");
		const pass = createProjection(engine);
		await pass();

		for (const core of fake.tasks.values()) {
			core.flowName = "other";
			core.stageName = "done";
		}

		await pass();

		expect(engine.store.listTasks()[0]?.stage).toBe("backlog");
	});
});

describe("projection observer", () => {
	it("reports every task and the end of the pass, and survives a failing observer", async () => {
		const { engine, errors, addTask } = createTestEngine();
		addTask("One");
		const seen: string[] = [];
		engine.observer = {
			task: (task) => {
				seen.push(task.key);
				throw new Error("task boom");
			},
			pass: async () => {
				seen.push("pass");
				throw new Error("pass boom");
			},
		};

		await createProjection(engine)();

		expect(seen).toEqual(["ABC-1", "pass"]);
		expect(errors.map(String)).toEqual([
			"Error: task boom",
			"Error: pass boom",
		]);
	});
});

describe("projection mirror (ADR 0071)", () => {
	it("runs the mirror once per pass after the tasks, and survives its failure", async () => {
		const { engine, errors, addTask } = createTestEngine();
		addTask("One");
		const seen: string[] = [];
		engine.observer = {
			task: (task) => {
				seen.push(task.key);
			},
			pass: async () => {
				seen.push("pass");
			},
		};
		engine.mirror = async (given) => {
			seen.push(given === engine ? "mirror" : "other engine");
			throw new Error("mirror boom");
		};

		await createProjection(engine)();

		expect(seen).toEqual(["ABC-1", "mirror", "pass"]);
		expect(errors.map(String)).toEqual(["Error: mirror boom"]);
	});
});
