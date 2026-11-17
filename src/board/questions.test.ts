import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { QuestionSource, type Store } from "../store/index.js";
import { questionContract, questionView } from "./contract-questions.js";
import { questionCounts, questionFields } from "./question-counts.js";
import { boardRow } from "./schema-row.js";

const ask = (
	store: Store,
	taskId: string,
	blocking = false,
	question = "Which region?",
) =>
	store.addOwnerQuestion({
		taskId,
		question,
		blocking,
		source: QuestionSource.Builder,
	});

describe("questionFields", () => {
	const counts = (open: number, blocking: number) => ({ open, blocking });

	it("counts the open questions and keeps the stage's own attention when none blocks", () => {
		expect(questionFields(counts(2, 0), "working", false)).toEqual({
			openQuestions: 2,
			attention: false,
		});
		expect(questionFields(counts(2, 0), "review", true)).toEqual({
			openQuestions: 2,
			attention: true,
		});
		expect(questionFields(undefined, "working", false)).toEqual({
			openQuestions: 0,
			attention: false,
		});
	});

	it("a blocking open question makes the card need the person, whatever the stage's name", () => {
		expect(questionFields(counts(1, 1), "some_custom_stage", false)).toEqual({
			openQuestions: 1,
			attention: true,
		});
	});

	it("a closed task shows nothing and does not need anyone", () => {
		for (const stage of ["done", "canceled"]) {
			expect(questionFields(counts(3, 1), stage, false)).toEqual({
				openQuestions: 0,
				attention: false,
			});
		}
	});
});

describe("questionCounts", () => {
	it("counts per task, blocking separately", () => {
		const board = createTestBoard();
		const a = board.addTask("a");
		const b = board.addTask("b");

		ask(board.store, a.id);
		ask(board.store, a.id, true);
		ask(board.store, b.id);
		board.store.answerOwnerQuestion(3, "yes");

		const counts = questionCounts(board.store.listOpenQuestions());

		expect(counts.get(a.id)).toEqual({ open: 2, blocking: 1 });
		expect(counts.has(b.id)).toBe(false);
	});
});

describe("board rows", () => {
	it("carry openQuestions, and a blocking one makes the card need attention in a stage that does not", async () => {
		const board = createTestBoard();
		const loose = await board.taskIn("loose", StageName.Building);
		const blocked = await board.taskIn("blocked", StageName.Building);
		const none = await board.taskIn("none", StageName.Building);

		ask(board.store, loose.id);
		ask(board.store, blocked.id, true);

		const rows = await board.handlers.board({ trackerId: board.projectId });
		const row = (key: string) => rows.find((item) => item.key === key);

		expect(row(loose.key)).toMatchObject({
			openQuestions: 1,
			attention: false,
		});
		expect(row(blocked.key)).toMatchObject({
			openQuestions: 1,
			attention: true,
		});
		expect(row(none.key)).toMatchObject({
			openQuestions: 0,
			attention: false,
		});
		for (const item of rows) {
			expect(boardRow.parse(item)).toEqual(item);
		}
	});

	it("name the question the card shows, blocking first, and a parked task's stop reason (ADR 0067)", async () => {
		const board = createTestBoard();
		const asking = await board.taskIn("asking", StageName.Building);
		const parked = await board.taskIn("parked", StageName.NeedsHuman, {
			reason: "verify failed after 3 attempts",
		});
		const quiet = await board.taskIn("quiet", StageName.Building, {
			reason: "an old reason",
		});

		ask(board.store, asking.id, false, "loose");
		ask(board.store, asking.id, true, "blocking");

		const rows = await board.handlers.board({ trackerId: board.projectId });
		const row = (key: string) => rows.find((item) => item.key === key);

		expect(row(asking.key)?.ownerQuestion).toEqual({
			text: "blocking",
			blocking: true,
		});
		expect(row(parked.key)?.stopReason).toBe("verify failed after 3 attempts");
		expect(row(quiet.key)).not.toHaveProperty("stopReason");
		expect(row(quiet.key)).not.toHaveProperty("ownerQuestion");
	});

	it("an answered question leaves the count, and a done task no longer counts", async () => {
		const board = createTestBoard();
		const first = await board.taskIn("first", StageName.Building);
		const second = await board.taskIn("second", StageName.Done);
		const answered = ask(board.store, first.id);

		ask(board.store, second.id, true);
		board.store.answerOwnerQuestion(answered.id, "eu");

		const rows = await board.handlers.board({ trackerId: board.projectId });

		expect(rows.map((item) => item.openQuestions)).toEqual([0, 0]);
		expect(rows.some((item) => item.ownerQuestion)).toBe(false);
		expect(rows.find((item) => item.key === second.key)?.attention).toBe(false);
	});
});

describe("questionList and questionAnswer", () => {
	it("lists a task's questions in the view's shape, oldest first, with times as numbers", async () => {
		const board = createTestBoard();
		const task = board.addTask("t");
		const one = ask(board.store, task.id, false, "one");
		const two = ask(board.store, task.id, true, "two");
		const list = await board.handlers.questionList({ key: task.key });

		expect(list.map((item) => item.id)).toEqual([one.id, two.id]);
		expect(list[1]).toMatchObject({
			question: "two",
			blocking: true,
			answer: null,
			answeredAt: null,
			source: "builder",
		});
		expect(typeof list[0]?.askedAt).toBe("number");
		expect(questionView.parse(list[0])).toEqual(list[0]);
		await expect(board.handlers.questionList({ key: "ZZZ-9" })).rejects.toThrow(
			"not found",
		);
	});

	it("carries the options, the recommendation and the context when the asker gave them (ADR 0068)", async () => {
		const board = createTestBoard();
		const task = board.addTask("t");
		const brief = {
			context: "Описание устарело.",
			options: [
				{ label: "A", consequence: "a" },
				{ label: "B", consequence: "b" },
			],
			recommended: 1,
			why: "проще",
		};

		ask(board.store, task.id);
		board.store.addOwnerQuestion({
			taskId: task.id,
			question: "Куда?",
			blocking: false,
			source: QuestionSource.Builder,
			brief,
		});

		const [plain, rich] = await board.handlers.questionList({ key: task.key });

		expect(plain).not.toHaveProperty("options");
		expect(rich).toMatchObject(brief);
		expect(questionView.parse(rich)).toEqual(rich);
	});

	it("stores an answer, says where it went and returns the new list", async () => {
		const board = createTestBoard();
		const task = await board.taskIn("t", StageName.Building);
		const asked = ask(board.store, task.id);
		const result = await board.handlers.questionAnswer({
			id: asked.id,
			answer: "eu-west",
		});

		expect(result.delivery).toBe("next_round");
		expect(result.questions[0]).toMatchObject({
			id: asked.id,
			answer: "eu-west",
		});
		expect(typeof result.questions[0]?.answeredAt).toBe("number");
		expect(board.published.map((item) => item.channel)).toContain(
			"gaffer-changed",
		);
		expect(board.store.listComments(task.id).at(-1)).toMatchObject({
			kind: "user",
			authorName: "You",
		});
	});

	it("refuses a blank answer at the schema and an unknown or answered question in the handler", async () => {
		const board = createTestBoard();
		const task = board.addTask("t");
		const asked = ask(board.store, task.id);
		const { input } = questionContract.questionAnswer;

		expect(input.safeParse({ id: 1, answer: "  " }).success).toBe(false);
		expect(input.safeParse({ id: 0, answer: "x" }).success).toBe(false);
		expect(input.safeParse({ id: 1, answer: "x", extra: 1 }).success).toBe(
			false,
		);

		await expect(
			board.handlers.questionAnswer({ id: 999, answer: "x" }),
		).rejects.toThrow("Gaffer: there is no question #999");
		await board.handlers.questionAnswer({ id: asked.id, answer: "x" });
		await expect(
			board.handlers.questionAnswer({ id: asked.id, answer: "y" }),
		).rejects.toThrow("was answered already");
	});
});
