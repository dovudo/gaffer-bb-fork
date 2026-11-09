import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { Stage } from "../store/index.js";

const failed = (
	board: ReturnType<typeof createTestBoard>,
	taskId: string,
	lastError: { effectName: string; message: string } | null,
) => {
	const link = board.store.getCoreTask(taskId);
	const core = link && board.fake.tasks.get(link.coreTaskId);

	if (core) {
		core.lastError = lastError;
	}
};

// KANBAN_SPEC: `merging` starts merge and lists no action, the stage that held a card silently.
describe("the effect that threw, on the board", () => {
	it("is on the card and in the detail, and the card needs a person", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", "merging");

		board.fake.hooks.finish(board.store.getCoreTask(task.id)?.coreTaskId ?? "");
		failed(board, task.id, { effectName: "merge", message: "cannot lock ref" });

		const [row] = await board.handlers.board({ trackerId: board.projectId });
		const detail = await board.handlers.task({ key: task.key });
		const error = { effect: "merge", message: "cannot lock ref" };

		expect(row?.effectError).toEqual(error);
		expect(detail.effectError).toEqual(error);
		expect(await board.handlers.attention()).toMatchObject({ needsHuman: 1 });
	});

	it("is nothing for a card whose effect runs or whose error belongs to another stage", async () => {
		const board = createTestBoard();
		const running = await board.taskIn("running", "merging");
		const old = await board.taskIn("old", "review");

		board.fake.hooks.finish(board.store.getCoreTask(old.id)?.coreTaskId ?? "");
		failed(board, running.id, { effectName: "merge", message: "boom" });
		failed(board, old.id, { effectName: "merge", message: "boom" });

		const rows = await board.handlers.board({ trackerId: board.projectId });

		// `running` still has its effect (the fake core leaves it waiting), `old` is in review.
		expect(rows.map((row) => row.effectError)).toEqual([null, null]);
		expect(await board.handlers.attention()).toMatchObject({ needsHuman: 0 });
	});

	it("a parked card shows the failure it was parked for, and is counted once", async () => {
		const board = createTestBoard();
		const effectError = { effect: "merge", message: "cannot lock ref" };
		const task = await board.taskIn("parked", "needs_human", { effectError });

		failed(board, task.id, { effectName: "merge", message: "cannot lock ref" });
		board.store.setStage(task.id, Stage.NeedsHuman);

		const [row] = await board.handlers.board({ trackerId: board.projectId });

		expect(row?.effectError).toEqual(effectError);
		expect(await board.handlers.attention()).toMatchObject({ needsHuman: 1 });
	});

	it("a card with no error carries null", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("fine", "building");
		const [row] = await board.handlers.board({ trackerId: board.projectId });

		expect(row?.effectError).toBeNull();
		expect(
			(await board.handlers.task({ key: task.key })).effectError,
		).toBeNull();
	});
});
