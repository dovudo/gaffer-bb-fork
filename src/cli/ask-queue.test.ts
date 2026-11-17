import { afterEach, describe, expect, it } from "vitest";
import { type World, world } from "../../test/sim/autonomy-world.js";
import { MAX_OPEN_PER_TASK } from "../owner-questions/index.js";
import { CommentKind } from "../store/index.js";
import { NON_BLOCKING_REPLY } from "./ask.js";

let current: World | undefined;

afterEach(() => current?.reset());

const start = async () => {
	current = world();

	return current;
};

const QUESTION = "Which region should the job run in?";

describe("ask --non-blocking", () => {
	it("records the question, does not park the task and answers with the plan's text", async () => {
		const w = await start();
		const { task, core, threadId } = await w.building();
		const result = await w.cmd(
			["ask", "ABC-1", "--non-blocking", "--question", QUESTION],
			{ threadId },
		);

		expect(result.exitCode).toBe(0);
		expect(result.stdout).toBe(NON_BLOCKING_REPLY);
		expect(NON_BLOCKING_REPLY).toBe(
			"Recorded; keep working on everything that does not depend on the answer; the answer will arrive as a message or in your next round's start prompt",
		);
		expect(w.store.listOwnerQuestions(task.id)).toEqual([
			expect.objectContaining({
				question: QUESTION,
				blocking: false,
				answer: null,
				source: "builder",
			}),
		]);
		// Nothing ran: no ask action, no stage change, no question in the task's data.
		expect(core.effectName).toBeNull();
		expect(core.stageName).toBe("building");
		expect(core.data.question ?? null).toBeNull();
		expect(w.store.listComments(task.id).at(-1)).toMatchObject({
			kind: CommentKind.Agent,
			threadId,
			body: expect.stringContaining(`(does not block): ${QUESTION}`),
		});
	});

	it("--json carries the question's id", async () => {
		const w = await start();
		const { threadId } = await w.building();
		const result = await w.json(
			["ask", "ABC-1", "--non-blocking", "--question", QUESTION],
			{ threadId },
		);

		expect(result.body).toEqual({
			ok: true,
			key: "ABC-1",
			questionId: 1,
			blocking: false,
		});
	});

	it("is not recorded twice when the agent asks the same open question again", async () => {
		const w = await start();
		const { task, threadId } = await w.building();
		const argv = ["ask", "ABC-1", "--non-blocking", "--question", QUESTION];

		await w.cmd(argv, { threadId });

		const again = await w.json(argv, { threadId });

		expect(again.body.questionId).toBe(1);
		expect(w.store.listOwnerQuestions(task.id)).toHaveLength(1);
	});

	it("limits how many open questions a task may have", async () => {
		const w = await start();
		const { task, threadId } = await w.building();

		for (let index = 0; index < MAX_OPEN_PER_TASK; index += 1) {
			const ok = await w.cmd(
				["ask", "ABC-1", "--non-blocking", "--question", `question ${index}`],
				{ threadId },
			);

			expect(ok.exitCode).toBe(0);
		}

		const refused = await w.json(
			["ask", "ABC-1", "--non-blocking", "--question", "one more"],
			{ threadId },
		);

		expect(refused.body.error.code).toBe("too_many_questions");
		expect(w.store.listOwnerQuestions(task.id)).toHaveLength(MAX_OPEN_PER_TASK);

		// An answered one frees a place.
		w.store.answerOwnerQuestion(1, "yes");
		expect(
			(
				await w.cmd(
					["ask", "ABC-1", "--non-blocking", "--question", "one more"],
					{ threadId },
				)
			).exitCode,
		).toBe(0);
	});

	it("is refused outside the task's builder thread, as ask is", async () => {
		const w = await start();
		const { task } = await w.building();
		const other = await w.building();

		for (const ctx of [{}, { threadId: other.threadId }]) {
			const result = await w.json(
				["ask", "ABC-1", "--non-blocking", "--question", QUESTION],
				ctx,
			);

			expect(result.body.error.code).toBe("not_builder_thread");
		}

		expect(w.store.listOwnerQuestions(task.id)).toEqual([]);
	});

	it("refuses a blank question", async () => {
		const w = await start();
		const { threadId } = await w.building();
		const result = await w.json(
			["ask", "ABC-1", "--non-blocking", "--question", "   "],
			{ threadId },
		);

		expect(result.body.error.code).toBe("invalid_value");
	});
});

describe("ask without the flag", () => {
	it("still parks the task, and keeps the question in the queue as blocking (ADR 0068)", async () => {
		const w = await start();
		const { task, core, coreTaskId, threadId } = await w.building();
		const result = await w.cmd(["ask", "ABC-1", "--question", QUESTION], {
			threadId,
		});

		expect(result.exitCode).toBe(0);
		expect(result.stdout).toContain("Stop now and wait");
		expect(core.effectName).toBe("ask");
		expect(core.data.question).toBe(QUESTION);

		await w.run(coreTaskId);

		expect(core.stageName).toBe("needs_human");
		expect(w.store.listOwnerQuestions(task.id)).toEqual([
			expect.objectContaining({
				question: QUESTION,
				blocking: true,
				answer: null,
				source: "builder",
			}),
		]);
	});

	it("resumes the parked task when the owner answers the queued question", async () => {
		const w = await start();
		const { core, coreTaskId, threadId } = await w.building();

		await w.cmd(["ask", "ABC-1", "--question", QUESTION], { threadId });
		await w.run(coreTaskId);

		const answered = await w.json([
			"answer",
			"ABC-1",
			"--question-id",
			"1",
			"--text",
			"eu-west",
		]);

		expect(answered.body).toMatchObject({ ok: true, delivery: "resumed" });
		expect(core.effectName).toBe("answer");
	});

	it("keeps the options, the recommendation and the context for the decision card", async () => {
		const w = await start();
		const { task, threadId } = await w.building();
		const result = await w.json(
			[
				"ask",
				"ABC-1",
				"--question",
				"Какой регион?",
				"--context",
				"Нужен регион для задания.",
				"--option",
				"eu-west :: ближе к клиентам",
				"--option",
				"us-east :: дешевле",
				"--recommend",
				"1",
				"--why",
				"задержка важнее цены",
			],
			{ threadId },
		);

		expect(result.body).toEqual({ ok: true, key: "ABC-1", questionId: 1 });
		expect(w.store.listOwnerQuestions(task.id)[0]?.brief).toEqual({
			context: "Нужен регион для задания.",
			options: [
				{ label: "eu-west", consequence: "ближе к клиентам" },
				{ label: "us-east", consequence: "дешевле" },
			],
			recommended: 0,
			why: "задержка важнее цены",
		});
	});

	it.each([
		[["--option", "only one :: x"], /2 or 3/],
		[
			["--option", "no separator", "--option", "b :: y"],
			/must be "<option> :: /,
		],
		[["--recommend", "1"], /needs --option/],
		[
			["--option", "a :: x", "--option", "b :: y", "--recommend", "3"],
			/between 1 and 2/,
		],
		[
			["--option", "a :: x", "--option", "b :: y", "--why", "because"],
			/--why explains --recommend/,
		],
	])(
		"refuses bad options %j, before anything is written",
		async (extra, message) => {
			const w = await start();
			const { task, core, threadId } = await w.building();
			const result = await w.json(
				["ask", "ABC-1", "--question", QUESTION, ...extra],
				{ threadId },
			);

			expect(result.body.error.code).toBe("invalid_value");
			expect(result.body.error.message).toMatch(message);
			expect(core.effectName).toBeNull();
			expect(w.store.listOwnerQuestions(task.id)).toEqual([]);
		},
	);
});

describe("answer", () => {
	const asked = async (w: World) => {
		const built = await w.building();

		await w.cmd(["ask", "ABC-1", "--non-blocking", "--question", QUESTION], {
			threadId: built.threadId,
		});

		return built;
	};

	it("stores the owner's answer and sends it to the live thread", async () => {
		const w = await start();
		const { threadId, task } = await asked(w);
		const result = await w.json([
			"answer",
			"ABC-1",
			"--question-id",
			"1",
			"--text",
			"eu-west",
		]);

		expect(result.exitCode).toBe(0);
		expect(result.body).toMatchObject({
			ok: true,
			questionId: 1,
			delivery: "live",
		});
		expect(w.store.getOwnerQuestion(1)?.answer).toBe("eu-west");
		expect(w.sent).toEqual([
			{
				threadId,
				text: expect.stringContaining(`#1 (${QUESTION}): eu-west`),
			},
		]);
		expect(w.store.listComments(task.id).at(-1)).toMatchObject({
			kind: CommentKind.User,
			authorName: "cli",
		});
	});

	it("says in plain text where the answer went", async () => {
		const w = await start();

		await asked(w);

		const result = await w.cmd([
			"answer",
			"ABC-1",
			"--question-id",
			"1",
			"--text",
			"eu-west",
		]);

		expect(result.stdout).toBe(
			"ABC-1: answer to #1 sent to the agent's live thread",
		);
	});

	it("is refused for the task's own agent threads: they never answer their own questions", async () => {
		const w = await start();
		const { threadId } = await asked(w);
		const result = await w.json(
			["answer", "ABC-1", "--question-id", "1", "--text", "my own answer"],
			{ threadId },
		);

		expect(result.body.error.code).toBe("owner_only");
		expect(w.store.getOwnerQuestion(1)?.answer).toBeNull();
	});

	it("refuses an unknown question, a question of another task and a second answer", async () => {
		const w = await start();

		await asked(w);

		const other = w.addTask("other");
		const run = (key: string, id: string) =>
			w.json(["answer", key, "--question-id", id, "--text", "x"]);

		expect((await run("ABC-1", "77")).body.error.message).toContain(
			"there is no question #77",
		);
		expect((await run(other.key, "1")).body.error.message).toContain(
			"there is no question #1 on this task",
		);
		expect((await run("ABC-1", "1")).exitCode).toBe(0);
		expect((await run("ABC-1", "1")).body.error.message).toContain(
			"was answered already",
		);
	});

	it("requires the question id and the text", async () => {
		const w = await start();

		await asked(w);

		expect((await w.cmd(["answer", "ABC-1", "--text", "x"])).exitCode).not.toBe(
			0,
		);
		expect(
			(await w.cmd(["answer", "ABC-1", "--question-id", "1"])).exitCode,
		).not.toBe(0);
	});
});
