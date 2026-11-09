import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { CommentKind, Stage } from "../store/index.js";
import { writeSettingsRow } from "../store/test-db.js";

describe("reads and stubs", () => {
	it("lists the projects as trackers", async () => {
		const board = createTestBoard();

		expect(await board.handlers.projects()).toEqual([
			{
				id: "all",
				prefix: "ALL",
				projectId: "all",
				projectName: "Все проекты",
			},
			{
				id: board.projectId,
				prefix: "ABC",
				projectId: board.projectId,
				projectName: "Demo",
				configured: false,
				machine: { id: null, name: "локально" },
			},
		]);
	});

	it("names a project's machine by its bb host name", async () => {
		const board = createTestBoard();

		board.store.updateSettings(board.projectId, { machineId: "host_srv" });

		const named = await board.handlers.projects();
		expect(named[1]).toMatchObject({
			machine: { id: "host_srv", name: "host_srv" },
		});
	});

	it("counts tasks that wait on a person", async () => {
		const board = createTestBoard();
		const stages = [Stage.Review, Stage.Review, Stage.NeedsHuman, Stage.Todo];

		for (const stage of stages) {
			board.store.setStage(board.addTask("work").id, stage);
		}

		expect(await board.handlers.attention()).toEqual({
			needsHuman: 1,
			review: 2,
			prOpen: 0,
		});
	});

	it("lists activity newest first, with the actor apart from the text", () => {
		const board = createTestBoard();
		const task = board.addTask("work");
		board.store.addComment({
			taskId: task.id,
			kind: CommentKind.User,
			authorName: "You",
			body: "first\nsecond line",
		});
		board.store.addComment({
			taskId: task.id,
			kind: CommentKind.System,
			authorName: "Gaffer",
			body: "Gaffer: verify failed",
		});
		board.store.addComment({
			taskId: task.id,
			kind: CommentKind.Agent,
			authorName: "thr_agent",
			body: "branch pushed",
		});

		const events = board.handlers.activity({ trackerId: board.projectId });

		expect(
			events.map(({ actor, event, text }) => [actor, event, text]),
		).toEqual([
			["agent", "comment", "branch pushed"],
			["gaffer", "gaffer", "Gaffer: verify failed"],
			["you", "comment", "first"],
		]);
	});

	it("steps of an unconfigured project show the defaults", () => {
		const board = createTestBoard();
		const { key } = board.addTask("work");
		const steps = board.handlers.steps({ key });

		expect(steps.map((step) => step.phase)).toEqual([
			"claim: worktree",
			"build",
			"merge: rebase + ff main",
		]);
		expect(steps[1]?.provider).toBe("no preset set");
	});

	it("steps follow the project's base, verify commands and preset", () => {
		const board = createTestBoard();
		const { key } = board.addTask("work");
		board.store.updateSettings(board.projectId, {
			base: "dev",
			presetName: "builder",
			verify: [
				{ name: "lint", run: "npm test" },
				{ name: "tests", run: "npm test" },
			],
		});

		expect(board.handlers.steps({ key }).map((step) => step.phase)).toEqual([
			"claim: worktree",
			"build",
			"verify lint: npm test",
			"verify tests: npm test",
			"merge: rebase + ff dev",
		]);
		expect(board.handlers.steps({ key })[1]?.provider).toBe(
			"preset builder missing",
		);

		board.store.savePreset({
			name: "builder",
			providerId: "codex",
			modelId: "gpt",
			reasoningLevel: "low",
			permissionMode: "auto",
			environmentKind: "worktree",
			instructions: "",
		});

		expect(board.handlers.steps({ key })[1]).toMatchObject({
			provider: "codex",
			model: "gpt",
		});
	});

	it("steps fail for an unknown key and for corrupt settings", () => {
		const board = createTestBoard();
		const { key } = board.addTask("work");
		writeSettingsRow(board.db, board.projectId, '{"maxAttempts":0}');

		expect(() => board.handlers.steps({ key: "ABC-99" })).toThrow(
			"task ABC-99 not found",
		);
		expect(() => board.handlers.steps({ key })).toThrow(
			"settings of project ABC are invalid: --max-attempts: ",
		);
	});

	it("the pool counts working tasks against themselves", () => {
		const board = createTestBoard();
		board.store.setStage(board.addTask("a").id, Stage.Building);
		board.store.setStage(board.addTask("b").id, Stage.Review);

		expect(board.handlers.pool()).toEqual({
			paused: false,
			shuttingDown: false,
			running: 1,
			max: 1,
		});
	});

	it("answers config and usage benignly and refuses relations", async () => {
		const board = createTestBoard();

		expect(board.handlers.usage().totals.input).toBeNull();
		const projectId = board.projectId;
		const patch = [{ path: ["x"], value: 1 }];

		expect(board.handlers.configSet({ projectId, patch }).ok).toBe(false);
		expect(board.handlers.configGet({ projectId }).error).toContain(
			"not supported",
		);
		expect(board.handlers.trackerList()[0]?.prefix).toBe("ABC");
		await expect(Promise.resolve().then(board.handlers.relate)).rejects.toThrow(
			"Relations is not supported",
		);
	});

	it("keeps stage names and store stages in step", () => {
		expect(Object.values(StageName)).toEqual(Object.values(Stage));
	});
});
