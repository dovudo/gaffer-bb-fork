import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";

type Board = ReturnType<typeof createTestBoard>;

const used = (board: Board, taskId: string, tokens: number) => {
	board.store.attachThread({
		taskId,
		threadId: "thread-b",
		presetName: "claude-builder",
		title: "Build",
	});
	board.store.recordThreadTokens("thread-b", tokens);
};

const effectOf = (board: Board) =>
	[...board.fake.tasks.values()][0]?.effectName ?? null;

describe("Rebuild with context on a budget stop", () => {
	it("is refused while the task is still over its budget (OC-7), pointing at the raise", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("OC-7", StageName.NeedsHuman, {
			reason: "Token budget exceeded: 200 of 100",
			budgetStage: StageName.Building,
			tokenLimit: 100,
		});

		used(board, task.id, 200);

		await expect(
			board.handlers.rebuild({ key: task.key, version: 1 }),
		).rejects.toThrow(
			'Gaffer: the token budget stopped this task (200 of 100 tokens used), so a rebuild would stop again at once. Use "Raise the budget and continue", or "Continue with new limit" under Tokens.',
		);
		expect(effectOf(board)).toBeNull();
	});

	it("runs once the budget is no longer exceeded, and for any other stop", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("OC-7", StageName.NeedsHuman, {
			budgetStage: StageName.Building,
			tokenLimit: 500,
		});

		used(board, task.id, 200);
		await board.handlers.rebuild({ key: task.key, version: 1 });

		expect(effectOf(board)).toBe("rebuild");
	});
});
