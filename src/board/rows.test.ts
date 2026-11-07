import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { Stage } from "../store/index.js";
import { Column } from "./columns.js";

const COLUMNS: [StageName, Column][] = [
	[StageName.Backlog, Column.Backlog],
	[StageName.Todo, Column.Todo],
	[StageName.Claiming, Column.Claiming],
	[StageName.Building, Column.Building],
	[StageName.Verifying, Column.Verifying],
	[StageName.Review, Column.Review],
	[StageName.Merging, Column.Merging],
	[StageName.NeedsHuman, Column.NeedsHuman],
	[StageName.Done, Column.Done],
	[StageName.Canceled, Column.Canceled],
];

describe("board rows", () => {
	it.each(COLUMNS)(
		"puts a task in %s into column %s",
		async (stage, column) => {
			const board = createTestBoard();
			await board.taskIn("work", stage);

			const [row] = await board.handlers.board({ trackerId: board.projectId });

			expect(row?.column).toBe(column);
			expect(row?.status).toBe(stage);
		},
	);

	it("falls back to the stored stage while the engine is down", async () => {
		const board = createTestBoard();
		const task = board.addTask("work");
		board.store.setStage(task.id, Stage.Todo);
		board.state.up = false;

		const [row] = await board.handlers.board({ trackerId: board.projectId });

		expect(row?.column).toBe(Column.Todo);
		expect(row?.ledger).toBeNull();
	});

	it("summarizes the ledger of a task in a working stage", async () => {
		const board = createTestBoard();
		await board.taskIn("work", StageName.Building, {
			attempts: 2,
			branch: "abc-1",
			threadId: "thread-9",
		});

		const [row] = await board.handlers.board({ trackerId: board.projectId });

		expect(row?.ledger).toEqual({
			phase: "impl",
			attempt: 2,
			rejections: 0,
			branch: "abc-1",
			runId: null,
			originThreadId: "thread-9",
		});
	});

	it("carries labels, a version and epic progress", async () => {
		const board = createTestBoard();
		const epic = board.addTask("epic");
		const child = board.store.createTask({
			projectId: board.projectId,
			title: "child",
			parentTaskId: epic.id,
		});
		board.store.addLabel(child.id, "ui");
		board.store.setStage(child.id, Stage.Done);

		const rows = await board.handlers.board({ trackerId: board.projectId });
		const epicRow = rows.find((row) => row.key === epic.key);
		const childRow = rows.find((row) => row.key === child.key);

		expect(epicRow?.progress).toEqual({ done: 1, total: 1 });
		expect(childRow?.epic).toBe(epic.key);
		expect(childRow?.labels).toEqual(["ui"]);
		expect(childRow?.version).toBeGreaterThan(0);
	});
});
