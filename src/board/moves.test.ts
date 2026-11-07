import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { CommentKind, Stage } from "../store/index.js";
import { Column } from "./columns.js";

const lastSystem = (
	board: ReturnType<typeof createTestBoard>,
	taskId: string,
) =>
	board.store
		.listComments(taskId)
		.filter((comment) => comment.kind === CommentKind.System)
		.at(-1)?.body;

describe("moves", () => {
	it.each([
		[StageName.Backlog, Column.Todo, "Plan"],
		[StageName.Todo, Column.Backlog, "Back to backlog"],
		[StageName.Todo, Column.Canceled, "Cancel"],
		[StageName.Todo, Column.Building, "Start"],
		[StageName.Review, Column.Building, "Request changes"],
		[StageName.Review, Column.Done, "Approve & merge"],
		[StageName.NeedsHuman, Column.Building, "Rebuild with context"],
		[StageName.NeedsHuman, Column.Done, "Mark merged"],
		[StageName.Done, Column.Todo, "Reopen"],
		[StageName.Building, Column.Todo, "Stop"],
		[StageName.Building, Column.Verifying, "Agent done → verify"],
		[StageName.Review, Column.Merging, "Approve & merge"],
		[StageName.NeedsHuman, Column.Todo, "Try from scratch"],
	])("moves %s to %s with %s", async (from, to, label) => {
		const board = createTestBoard();
		const task = await board.taskIn("work", from);

		const result = await board.handlers.move({
			key: task.key,
			version: 1,
			to,
		});

		expect(result.ok).toBe(true);
		expect(lastSystem(board, task.id)).toBe(`${label} by You`);
	});

	it("refuses a move the stage does not allow, with the rules' text", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Todo);

		await expect(
			board.handlers.move({ key: task.key, version: 1, to: Column.Review }),
		).rejects.toThrow(
			"Gaffer: todo → review is not allowed; use Start or Back to backlog or Cancel",
		);
		expect(lastSystem(board, task.id)).toBeUndefined();
	});

	it.each([Column.Review, Column.Merging])(
		"refuses dragging a building task into %s",
		async (to) => {
			const board = createTestBoard();
			const task = await board.taskIn("work", StageName.Building);

			await expect(
				board.handlers.move({ key: task.key, version: 1, to }),
			).rejects.toThrow("not allowed");
		},
	);

	it("refuses a move into needs human", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review);

		await expect(
			board.handlers.move({ key: task.key, version: 1, to: Column.NeedsHuman }),
		).rejects.toThrow("not allowed");
	});

	it("setStatus moves to the column of the status", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Todo);

		await board.handlers.setStatus({
			key: task.key,
			version: 1,
			status: Stage.Canceled,
			force: true,
		});

		expect(lastSystem(board, task.id)).toBe("Cancel by You");
	});

	it("says the engine is starting when it is down", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Todo);
		board.state.up = false;

		await expect(
			board.handlers.move({ key: task.key, version: 1, to: Column.Backlog }),
		).rejects.toThrow("Gaffer engine is starting");
	});
});
