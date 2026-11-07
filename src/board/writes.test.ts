import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { CommentKind, LiveStatus, Priority, Stage } from "../store/index.js";
import { Column } from "./columns.js";

describe("writes", () => {
	it("creates a todo task with labels and a core task", async () => {
		const board = createTestBoard();

		const detail = await board.handlers.create({
			tracker: board.projectId,
			title: "New",
			status: "todo",
			priority: Priority.High,
			labels: ["ui", "api"],
		});

		expect(detail.column).toBe(Column.Todo);
		expect(detail.task).toMatchObject({
			title: "New",
			priority: "high",
			labels: ["api", "ui"],
		});
		expect([...board.fake.tasks.values()][0]?.stageName).toBe(StageName.Todo);
	});

	it("creates in backlog by default, and without an engine leaves the core task to the projection", async () => {
		const board = createTestBoard();
		board.state.up = false;

		const detail = await board.handlers.create({
			tracker: board.projectId,
			title: "Later",
		});

		expect(detail.column).toBe(Column.Backlog);
		expect(board.fake.tasks.size).toBe(0);
	});

	it("updates fields and labels, and edits the description", async () => {
		const board = createTestBoard();
		const task = board.addTask("Old");
		board.store.addLabel(task.id, "stale");

		await board.handlers.update({
			key: task.key,
			version: 1,
			change: { title: "Renamed", labels: ["fresh"] },
		});
		const result = await board.handlers.edit({
			key: task.key,
			version: 1,
			description: "details",
		});

		expect(result.ok && result.detail.task).toMatchObject({
			title: "Renamed",
			description: "details",
			labels: ["fresh"],
		});
	});

	it("comments as the person and steers the live agent thread", async () => {
		const board = createTestBoard();
		const task = board.addTask("work");
		board.store.attachThread({
			taskId: task.id,
			threadId: "thread-1",
			presetName: "p",
			title: "Build",
			liveStatus: LiveStatus.Working,
		});

		const detail = await board.handlers.comment({
			key: task.key,
			body: "also add tests",
		});

		expect(detail.comments[0]).toMatchObject({
			actor: "human",
			authorName: "You",
		});
		expect(board.threads.sent).toEqual([
			{ threadId: "thread-1", text: "You commented on ABC-1: also add tests" },
		]);
	});

	it("does not steer a finished thread, and warns when the send fails", async () => {
		const board = createTestBoard();
		const task = board.addTask("work");
		board.store.attachThread({
			taskId: task.id,
			threadId: "thread-1",
			presetName: "p",
			title: "Build",
			liveStatus: LiveStatus.Completed,
		});

		await board.handlers.comment({ key: task.key, body: "late" });

		expect(board.threads.sent).toEqual([]);

		board.store.setLiveStatus("thread-1", LiveStatus.Idle);
		board.threads.threads.send = async () => {
			throw new Error("gone");
		};
		await board.handlers.comment({ key: task.key, body: "again" });

		expect(board.warnings[0]).toContain("gone");
	});

	it("refuses to delete a working task without force, cancels it with force", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Building);

		await expect(
			board.handlers.delete({ key: task.key, version: 1 }),
		).rejects.toThrow("stop it first");
		expect(board.store.getTaskById(task.id)).toBeDefined();

		const result = await board.handlers.delete({
			key: task.key,
			version: 1,
			force: true,
		});

		expect(result).toEqual({ ok: true, deleted: task.key });
		expect(board.store.getTaskById(task.id)).toBeUndefined();
		expect([...board.fake.tasks.values()][0]?.effectName).toBe("cancel");
	});

	it("deletes an idle task without force", async () => {
		const board = createTestBoard();
		const task = board.addTask("idle");
		board.store.setStage(task.id, Stage.Backlog);

		await board.handlers.delete({ key: task.key, version: 1 });

		expect(board.store.getTaskById(task.id)).toBeUndefined();
	});

	it("keeps user comments of kind user", async () => {
		const board = createTestBoard();
		const task = board.addTask("work");

		await board.handlers.comment({ key: task.key, body: "hi" });

		expect(board.store.listComments(task.id)[0]?.kind).toBe(CommentKind.User);
	});

	it.each([
		StageName.Claiming,
		StageName.Building,
		StageName.Verifying,
		StageName.Review,
		StageName.NeedsHuman,
	])("delete of a task in %s needs force and cancels it", async (stage) => {
		const board = createTestBoard();
		const task = await board.taskIn("work", stage);

		await expect(
			board.handlers.delete({ key: task.key, version: 1 }),
		).rejects.toThrow("stop it first");
		await board.handlers.delete({ key: task.key, version: 1, force: true });

		expect(board.store.getTaskById(task.id)).toBeUndefined();
		expect([...board.fake.tasks.values()][0]?.effectName).toBe("cancel");
	});

	it.each([
		StageName.Backlog,
		StageName.Todo,
		StageName.Done,
		StageName.Canceled,
	])("delete of a task in %s needs no force", async (stage) => {
		const board = createTestBoard();
		const task = await board.taskIn("work", stage);

		await board.handlers.delete({ key: task.key, version: 1 });

		expect(board.store.getTaskById(task.id)).toBeUndefined();
		expect([...board.fake.tasks.values()][0]?.effectName).toBeNull();
	});

	it("refuses to delete a merging task, even with force", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Merging);

		await expect(
			board.handlers.delete({ key: task.key, version: 1, force: true }),
		).rejects.toThrow("cannot be deleted while it is merging");
		expect(board.store.getTaskById(task.id)).toBeDefined();
	});
});
