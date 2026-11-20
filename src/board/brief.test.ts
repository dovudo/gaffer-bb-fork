import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { TPOPS8_BRIEF } from "../briefer/fixtures-tpops8.js";
import { BriefState, QuestionSource } from "../store/index.js";
import { gatherBrief } from "./brief-facts.js";
import { detailByKey } from "./detail.js";

const READY = JSON.stringify({ ...TPOPS8_BRIEF });

const setup = async () => {
	const board = createTestBoard();
	const task = await board.taskIn("Gmail T5", "needs_human", {
		worktreePath: "/wt/ABC-1",
		branch: "abc-1",
		threadId: "thr-worker",
		reason: "Agent question: which router?",
	});
	const core = [...board.fake.tasks.values()].find(
		(item) => item.data.taskId === task.id,
	);

	board.store.setBbProjectId(board.projectId, "bb-1");

	return { board, task, counter: core?.counter ?? -1 };
};

const ready = (
	board: ReturnType<typeof createTestBoard>,
	taskId: string,
	counter: number,
) => {
	board.store.queueBrief(taskId, counter);
	board.store.startBrief(taskId, counter, 1);
	board.store.armBrief(taskId, counter, "{}", 42);
	board.store.setBriefThread(taskId, counter, "thr-brief", "m");
	board.store.finishBrief("thr-brief", READY, null);
};

describe("the owner brief on the board (ADR 0069)", () => {
	it("gathers what the panel shows: the stop, the stage's actions, questions, comments and the worker", async () => {
		const { board, task } = await setup();

		board.threads.outputs.set("thr-worker", "I stopped: which router?");
		board.store.addOwnerQuestion({
			taskId: task.id,
			question: "Which router?",
			blocking: true,
			source: QuestionSource.Builder,
		});

		const gathered = await gatherBrief(board.ports, task.id);

		expect(gathered).toMatchObject({
			place: {
				bbProjectId: "bb-1",
				directory: "/wt/ABC-1",
				machineId: null,
				hidden: true,
			},
			facts: {
				key: task.key,
				parked: true,
				reason: "Agent question: which router?",
				branch: "abc-1",
				workerThreadId: "thr-worker",
				workerTail: "I stopped: which router?",
				questions: [
					{ question: "Which router?", blocking: true, answer: null },
				],
			},
		});
		expect(
			"facts" in gathered && gathered.facts.actions.length,
		).toBeGreaterThan(0);
	});

	it("reads the linked bb project's source when the task has no worktree and the project no repo path (a goal in plan review)", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("goal", "needs_human", {});

		board.store.setBbProjectId(board.projectId, "bb-1");
		board.source.path.value = "/src/truck";

		expect(await gatherBrief(board.ports, task.id)).toMatchObject({
			place: { directory: "/src/truck" },
		});

		board.source.path.value = null;
		expect(await gatherBrief(board.ports, task.id)).toEqual({
			error:
				"the task has no worktree, and the project has no repository path or linked bb source to read",
		});
	});

	it("cannot brief a task whose project is not linked to bb", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("unlinked", "needs_human", {
			worktreePath: "/wt/ABC-1",
		});

		expect(await gatherBrief(board.ports, task.id)).toEqual({
			error: "project ABC is not linked to a bb project",
		});
	});

	it("shows a ready brief of the current stop on the detail and the board row, and none of an earlier stop", async () => {
		const { board, task, counter } = await setup();

		ready(board, task.id, counter);

		const detail = await detailByKey(board.ports, task.key);
		const rows = await board.handlers.board({ trackerId: board.projectId });

		expect(detail.brief).toMatchObject({
			state: BriefState.Ready,
			since: 42,
			brief: { question: TPOPS8_BRIEF.question, recommended: 0 },
		});
		expect(rows.find((row) => row.key === task.key)?.briefQuestion).toBe(
			TPOPS8_BRIEF.question,
		);

		ready(board, task.id, counter - 1);
		expect((await detailByKey(board.ports, task.key)).brief).toBeNull();
		expect(
			(await board.handlers.board({ trackerId: board.projectId })).find(
				(row) => row.key === task.key,
			)?.briefQuestion,
		).toBeUndefined();
	});

	it("briefs the current stop again on «Разобрать заново», stopping and archiving a briefer still writing it", async () => {
		const { board, task, counter } = await setup();

		board.store.queueBrief(task.id, counter);
		board.store.startBrief(task.id, counter, 1);
		board.store.setBriefThread(task.id, counter, "thr-old", "m");

		const detail = await board.handlers.briefAgain({ key: task.key });

		expect(board.threads.stopped).toEqual(["thr-old"]);
		expect(board.threads.archived).toEqual(["thr-old"]);
		expect(detail.brief).toMatchObject({
			state: BriefState.Queued,
			brief: null,
		});
	});

	it("shows why a brief of the current stop failed", async () => {
		const { board, task, counter } = await setup();

		board.store.queueBrief(task.id, counter);
		board.store.startBrief(task.id, counter, 1);
		board.store.failBrief(task.id, counter, "no briefer model is available");

		expect((await detailByKey(board.ports, task.key)).brief).toMatchObject({
			state: BriefState.Failed,
			error: "no briefer model is available",
		});
	});

	it("refuses «Разобрать заново» for a task that does not wait for a person", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("busy", "building");

		await expect(board.handlers.briefAgain({ key: task.key })).rejects.toThrow(
			"does not wait for you",
		);
	});
});
