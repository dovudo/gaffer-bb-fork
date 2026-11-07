import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import {
	FROZEN_CANCEL_COMMENT,
	FROZEN_RETRY_COMMENT,
} from "../../test/fixtures/kanban-frozen/index.js";
import { StageName } from "../flow/index.js";
import { CommentKind } from "../store/index.js";

type Board = ReturnType<typeof createTestBoard>;

const systemBodies = (board: Board, taskId: string) =>
	board.store
		.listComments(taskId)
		.filter((comment) => comment.kind === CommentKind.System)
		.map((comment) => comment.body);

const effectOf = (board: Board) =>
	[...board.fake.tasks.values()][0]?.effectName;

describe("actions", () => {
	it("approve calls the effect and notes it", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review);

		const detail = await board.handlers.approve({ key: task.key });

		expect(detail.paused).toBe(false);
		expect(effectOf(board)).toBe("approve");
		expect(systemBodies(board, task.id)).toEqual(["Approve & merge by You"]);
		expect(board.published).toEqual([
			{ channel: "gaffer-changed", payload: {} },
		]);
		expect(board.settles.count).toBe(1);
	});

	it("refuses an action the stage does not allow, without a comment", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Todo);

		await expect(board.handlers.approve({ key: task.key })).rejects.toThrow(
			"Gaffer: Approve & merge is not allowed in todo",
		);
		await expect(
			board.handlers.rebuild({ key: task.key, version: 1 }),
		).rejects.toThrow("Gaffer: Rebuild with context is not allowed in todo");
		expect(systemBodies(board, task.id)).toEqual([]);
	});

	it("requestChanges stores the comment, then reworks", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review);

		await board.handlers.requestChanges({
			key: task.key,
			comment: "use const",
		});

		expect(effectOf(board)).toBe("rework");
		expect(board.store.listComments(task.id).map((item) => item.kind)).toEqual([
			CommentKind.User,
			CommentKind.System,
		]);
		expect(board.threads.sent).toEqual([]);
	});

	it("stop picks the effect for its target", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Building);

		await board.handlers.stop({ key: task.key, version: 1, to: "backlog" });

		expect(effectOf(board)).toBe("backlog");
		expect(systemBodies(board, task.id)).toEqual(["Back to backlog by You"]);
	});

	it("release stops, and refuses where nothing runs", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Building);
		const done = await board.taskIn("closed", StageName.Done);

		await board.handlers.release({ key: task.key, version: 1 });

		expect(systemBodies(board, task.id)).toEqual(["Stop by You"]);
		await expect(
			board.handlers.release({ key: done.key, version: 1 }),
		).rejects.toThrow("Stop or Back to backlog is not allowed in done");
	});

	it("resolveConflicts notes the request and rebuilds", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.NeedsHuman);

		await board.handlers.resolveConflicts({ key: task.key, version: 1 });

		expect(systemBodies(board, task.id)).toEqual(["Resolve conflicts by You"]);
	});

	it("adopt, markMerged, cancel and revert each call their effect", async () => {
		const board = createTestBoard();
		const stuck = await board.taskIn("stuck", StageName.NeedsHuman);
		const merged = await board.taskIn("merged", StageName.Done);

		await board.handlers.adopt({ key: stuck.key });
		await board.handlers.markMerged({ key: stuck.key, version: 1 });
		await board.handlers.cancel({ key: stuck.key, version: 1 });
		await board.handlers.revert({ key: merged.key });

		expect(systemBodies(board, stuck.id)).toEqual([
			"Adopt branch by You",
			"Mark merged by You",
			"Cancel by You",
		]);
		expect(systemBodies(board, merged.id)).toEqual(["Revert by You"]);
		await expect(
			board.handlers.revert({ key: merged.key, cancel: true }),
		).rejects.toThrow("cannot be canceled");
	});

	it("retry and cancel write today's move-path comments", async () => {
		const board = createTestBoard();
		const retried = await board.taskIn("again", StageName.NeedsHuman);
		const canceled = await board.taskIn("drop", StageName.NeedsHuman);

		await board.handlers.retry({ key: retried.key, version: 1 });
		await board.handlers.cancel({ key: canceled.key, version: 1 });

		expect(systemBodies(board, retried.id)).toEqual([FROZEN_RETRY_COMMENT]);
		expect(systemBodies(board, canceled.id)).toEqual([FROZEN_CANCEL_COMMENT]);
	});

	it("investigate returns the thread the effect spawned", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("stuck", StageName.NeedsHuman);
		const call = board.engine.core.call;
		board.engine.core.call = async (...args) => {
			board.store.attachThread({
				taskId: task.id,
				threadId: "thread-inv",
				presetName: "p",
				title: "Investigate",
			});

			return call(...args);
		};

		expect(await board.handlers.investigate({ key: task.key })).toEqual({
			threadId: "thread-inv",
		});
	});

	it("says the engine is starting when it is down", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review);
		board.state.up = false;

		await expect(board.handlers.approve({ key: task.key })).rejects.toThrow(
			"Gaffer engine is starting",
		);
	});

	it("requestChanges and resolveConflicts write nothing when refused", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Todo);

		await expect(
			board.handlers.requestChanges({ key: task.key, comment: "fix" }),
		).rejects.toThrow("Gaffer: Request changes is not allowed in todo");
		await expect(
			board.handlers.resolveConflicts({ key: task.key, version: 1 }),
		).rejects.toThrow("Gaffer: Rebuild with context is not allowed in todo");
		expect(board.store.listComments(task.id)).toEqual([]);
	});

	it("requestChanges and resolveConflicts write nothing while the engine is down", async () => {
		const board = createTestBoard();
		const review = await board.taskIn("review", StageName.Review);
		const stuck = await board.taskIn("stuck", StageName.NeedsHuman);
		board.state.up = false;

		await expect(
			board.handlers.requestChanges({ key: review.key, comment: "fix" }),
		).rejects.toThrow("Gaffer engine is starting");
		await expect(
			board.handlers.resolveConflicts({ key: stuck.key, version: 1 }),
		).rejects.toThrow("Gaffer engine is starting");
		expect(board.store.listComments(review.id)).toEqual([]);
		expect(board.store.listComments(stuck.id)).toEqual([]);
	});

	it("investigate gives up after the wait, sleeping through the port", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("stuck", StageName.NeedsHuman);

		await expect(board.handlers.investigate({ key: task.key })).rejects.toThrow(
			"the investigation is starting",
		);
		expect(board.sleeps.length).toBe(41);
		expect(board.sleeps[0]).toBe(500);
	});
});
