import { describe, expect, it, vi } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { CommentKind, LiveStatus } from "../store/index.js";
import { writeSettingsRow } from "../store/test-db.js";

const REVIEW = {
	reviewedSha: "abc1234",
	commits: ["abc1234 add sum"],
	diffStat: " sum.mjs | 2 ++\n 1 file changed, 2 insertions(+)",
	verify: [{ name: "tests", ok: true, output: "ok" }],
};

describe("task detail", () => {
	it("has comments with actors, the project and the thread", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Building, {
			threadId: "thread-1",
			attempts: 1,
		});
		board.store.addComment({
			taskId: task.id,
			kind: CommentKind.User,
			authorName: "You",
			body: "hello",
		});
		board.store.attachThread({
			taskId: task.id,
			threadId: "thread-1",
			presetName: "p",
			title: "Build",
			liveStatus: LiveStatus.Working,
		});

		const detail = await board.handlers.task({ key: task.key });

		expect(detail.comments[0]).toMatchObject({ actor: "human", body: "hello" });
		expect(detail.tracker).toEqual({ prefix: "ABC", projectName: "Demo" });
		expect(detail.thread).toMatchObject({ id: "thread-1", title: "Build" });
		expect(detail.history[0]).toMatchObject({ event: "run" });
		expect(detail.ledger?.worktree).toBeNull();
	});

	it("shows the review record with the agent report and changed files", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review, {
			review: REVIEW,
			threadId: "thread-1",
			branch: "abc-1",
			worktreePath: "/tmp/wt",
			baseSha: "base1",
		});
		board.threads.threads.output = async () => " Done: added sum ";
		board.git.numstat = vi.fn(async () => [
			{ path: "sum.mjs", added: 2, deleted: 1 },
		]);

		const detail = await board.handlers.task({ key: task.key });

		expect(detail.review).toMatchObject({
			taskKey: task.key,
			reviewedSha: "abc1234",
			packet: {
				branch: "abc-1",
				diffStat: "1 file changed, 2 insertions(+)",
				files: [{ path: "sum.mjs", added: 2, removed: 1 }],
				commits: ["abc1234 add sum"],
			},
			report: { state: "ok", summary: "Done: added sum" },
		});
		expect(detail.reviewPacket?.markdown).toContain("pass tests");
		expect(board.git.numstat).toHaveBeenCalledWith(
			"/tmp/wt",
			"base1",
			"abc1234",
		);
	});

	it("reports an empty or unavailable agent report and no files on git failure", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review, {
			review: REVIEW,
			worktreePath: "/tmp/wt",
		});
		board.git.numstat = async () => {
			throw new Error("boom");
		};

		const detail = await board.handlers.task({ key: task.key });

		expect(detail.review?.report.state).toBe("unavailable");
		expect(detail.review?.packet.files).toEqual([]);

		board.threads.threads.output = async () => null;
		const core = [...board.fake.tasks.values()][0];
		if (core) {
			core.data.threadId = "thread-1";
		}

		expect(
			(await board.handlers.task({ key: task.key })).review?.report.state,
		).toBe("empty");
	});

	it("diffs against the project's base, and shows no files when its settings are corrupt", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("work", StageName.Review, {
			review: REVIEW,
			worktreePath: "/tmp/wt",
		});
		const recorded = await board.taskIn("recorded", StageName.Review, {
			review: REVIEW,
			worktreePath: "/tmp/wt",
			baseSha: "base1",
		});
		board.git.numstat = vi.fn(async () => [
			{ path: "sum.mjs", added: 2, deleted: 1 },
		]);
		board.store.updateSettings(board.projectId, { base: "dev" });
		await board.handlers.task({ key: task.key });

		expect(board.git.numstat).toHaveBeenLastCalledWith(
			"/tmp/wt",
			"dev",
			"abc1234",
		);

		writeSettingsRow(board.db, board.projectId, "not json");

		const corrupt = await board.handlers.task({ key: task.key });
		const kept = await board.handlers.task({ key: recorded.key });

		expect(corrupt.review?.packet.files).toEqual([]);
		expect(kept.review?.packet.files).toHaveLength(1);
	});

	it("offers revert for a merged done task and adopt for a needs-human branch", async () => {
		const board = createTestBoard();
		const done = await board.taskIn("merged", StageName.Done, {
			mergedSha: "m1",
			baseSha: "b1",
		});
		const stuck = await board.taskIn("stuck", StageName.NeedsHuman, {
			branch: "abc-2",
			reason: "verify failed",
		});

		const doneDetail = await board.handlers.task({ key: done.key });
		const stuckDetail = await board.handlers.task({ key: stuck.key });

		expect(doneDetail.revert).toEqual({
			state: "available",
			range: { base: "b1", tip: "m1" },
			reason: null,
			sha: null,
		});
		expect(stuckDetail.adoptable).toBe(true);
		expect(stuckDetail.history).toEqual([
			expect.objectContaining({
				event: "needs-human",
				detail: "verify failed",
			}),
		]);
		expect(stuckDetail.revert.state).toBe("unavailable");
	});

	it("throws for an unknown key", async () => {
		const board = createTestBoard();

		await expect(board.handlers.task({ key: "NOPE-1" })).rejects.toThrow(
			"task NOPE-1 not found",
		);
	});
});
