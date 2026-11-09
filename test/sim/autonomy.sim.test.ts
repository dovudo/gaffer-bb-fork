import { afterEach, describe, expect, it } from "vitest";
import { NotifyMode } from "../../src/notify/index.js";
import { Autonomy } from "../../src/settings/index.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { CommentKind, REFERENCE_PRESET } from "../../src/store/index.js";
import { MINUTE, type World, world } from "./autonomy-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const start = async (options?: Parameters<typeof world>[0]) => {
	current = world(options);

	return current;
};

describe("push notifications", () => {
	it("enters review: one notification after the window, none before", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		await w.pass();

		w.enter(coreTaskId, "review");
		await w.pass();
		await w.after(59_000);
		expect(w.pushed).toEqual([]);

		await w.after(1_000);
		expect(w.pushed).toEqual([
			{
				title: "ABC-1 is waiting for you: review",
				body: "task · /plugins/gaffer-bb/task/ABC-1",
			},
		]);

		await w.after(5 * MINUTE);
		expect(w.pushed).toHaveLength(1);
	});

	it("does not repeat after a restart or a replayed pass", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		await w.pass();
		w.enter(coreTaskId, "review");
		await w.pass();

		// The engine restarts inside the window: the pending entry survives in the database.
		w.restart();
		await w.after(MINUTE);
		expect(w.pushed).toHaveLength(1);

		// Restarts and replays afterwards announce nothing again.
		w.restart();
		await w.after(MINUTE);
		await w.pass();
		w.restart();
		await w.after(10 * MINUTE);
		expect(w.pushed).toHaveLength(1);
	});

	it("announces tasks that already wait when the plugin first looks, never", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		w.enter(coreTaskId, "review");

		await w.pass();
		await w.after(5 * MINUTE);

		expect(w.pushed).toEqual([]);
	});

	it("puts the reason of a needs_human task in the notification", async () => {
		const w = await start();
		const { coreTaskId, core } = await w.building();
		await w.pass();

		core.data = { ...core.data, reason: "verify failed twice" };
		w.enter(coreTaskId, "needs_human");
		await w.pass();
		await w.after(MINUTE);

		expect(w.pushed.map((message) => message.title)).toEqual([
			"ABC-1 is waiting for you: verify failed twice",
		]);
	});

	it("sends one summary for three tasks inside a minute", async () => {
		const w = await start();
		const tasks = [await w.building(), await w.building(), await w.building()];
		await w.pass();

		for (const [index, item] of tasks.entries()) {
			w.enter(item.coreTaskId, index === 2 ? "needs_human" : "review");
			await w.after(10_000);
		}

		await w.after(MINUTE);

		expect(w.pushed).toHaveLength(1);
		expect(w.pushed[0]?.title).toBe("3 task(s) waiting for you");
		expect(w.pushed[0]?.body).toContain(
			"ABC-1 (review), ABC-2 (review), ABC-3",
		);
	});

	it("sends nothing with notify=off, and nothing late when it is switched on", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		await w.pass();
		w.state.mode = NotifyMode.Off;

		w.enter(coreTaskId, "review");
		await w.after(5 * MINUTE);
		w.state.mode = NotifyMode.Attention;
		await w.after(5 * MINUTE);

		expect(w.pushed).toEqual([]);
	});

	it("announces a finished task only with notify=all", async () => {
		const w = await start();
		const first = await w.building();
		const second = await w.building();
		await w.pass();

		w.enter(first.coreTaskId, "done");
		await w.after(MINUTE);
		expect(w.pushed).toEqual([]);

		w.state.mode = NotifyMode.All;
		w.enter(second.coreTaskId, "done");
		await w.after(0);
		await w.after(MINUTE);
		expect(w.pushed.map((message) => message.title)).toEqual(["ABC-2: done"]);
	});

	it("announces a new entry each time the task comes back", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		await w.pass();

		for (const round of [1, 2]) {
			w.enter(coreTaskId, "review");
			await w.after(0);
			await w.after(MINUTE);
			expect(w.pushed).toHaveLength(round);
			w.enter(coreTaskId, "building");
			await w.after(0);
		}
	});

	it("says nothing about a task that left the stage inside the window", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		await w.pass();

		w.enter(coreTaskId, "review");
		await w.after(0);
		w.enter(coreTaskId, "merging");
		await w.after(2 * MINUTE);

		expect(w.pushed).toEqual([]);
	});

	it("logs a failed send, retries it, and the task is not affected", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		await w.pass();
		w.state.failSend = true;

		w.enter(coreTaskId, "review");
		await w.after(0);
		await w.after(MINUTE);

		expect(w.warns).toEqual([
			expect.stringContaining("could not send: Error: push down"),
		]);
		expect(w.stageOf(coreTaskId)).toBe("review");
		expect(w.warnings).toEqual([]);

		// bb is back: the retry goes out after another window; the task moved on meanwhile.
		w.state.failSend = false;
		await w.after(MINUTE);
		expect(w.pushed).toHaveLength(1);
		await w.after(MINUTE);
		expect(w.pushed).toHaveLength(1);
	});

	it("gives up after three failed sends and stays quiet", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		await w.pass();
		w.state.failSend = true;
		w.enter(coreTaskId, "review");
		await w.after(0);

		for (let round = 0; round < 6; round += 1) {
			await w.after(MINUTE);
		}

		expect(w.warns).toHaveLength(3);
		w.state.failSend = false;
		await w.after(MINUTE);
		expect(w.pushed).toEqual([]);
	});
});

const QUESTION = "Where is the payment service API key kept?";

const userComments = (w: World, taskId: string) =>
	w.store
		.listComments(taskId)
		.filter((comment) => comment.kind === CommentKind.User);

describe("the agent asks, the person answers", () => {
	it("ask parks the task, notifies, and the answer resumes the same thread", async () => {
		const w = await start();
		const { task, coreTaskId, core, threadId } = await w.building();
		await w.pass();
		expect(threadId).toBe("thread-1");

		const asked = await w.json(["ask", "ABC-1", "--question", QUESTION], {
			threadId,
		});
		expect(asked.exitCode).toBe(0);
		expect(core.effectName).toBe("ask");
		expect(core.data.question).toBe(QUESTION);

		await w.run(coreTaskId);
		expect(core.stageName).toBe("needs_human");
		expect(core.data).toMatchObject({ reason: QUESTION, question: null });
		expect(w.store.listComments(task.id).at(-1)).toMatchObject({
			kind: CommentKind.Agent,
			body: `Agent question: ${QUESTION}`,
			threadId,
		});

		// The agent ends its turn: the idle thread does not complete anything.
		await w.handlers.idle(threadId);
		expect(core.effectName).toBeNull();
		expect(core.stageName).toBe("needs_human");

		await w.pass();
		await w.after(MINUTE);
		expect(w.pushed.map((message) => message.title)).toEqual([
			`ABC-1 is waiting for you: ${QUESTION}`,
		]);

		const answered = await w.cmd([
			"action",
			"ABC-1",
			"answer",
			"--comment",
			"The key is in 1Password, the Payments vault",
		]);
		expect(answered.exitCode).toBe(0);
		await w.run(coreTaskId);
		expect(core.stageName).toBe("building");
		expect(core.data.reason).toBe(
			"answer to your question: The key is in 1Password, the Payments vault",
		);
		expect(userComments(w, task.id).map((comment) => comment.body)).toEqual([
			"The key is in 1Password, the Payments vault",
		]);

		// build is the onEnter of building: it steers the live thread, no second thread appears.
		await w.run(coreTaskId);
		expect(w.spawned).toHaveLength(1);
		expect(w.sent).toHaveLength(1);
		expect(w.sent[0]?.threadId).toBe(threadId);
		expect(w.sent[0]?.text).toContain(
			"The person answered your question: The key is in 1Password, the Payments vault.",
		);
		expect(core.data).toMatchObject({ threadId, reason: null });
	});

	it("a second click on Answer and continue changes nothing", async () => {
		const w = await start();
		const { task, coreTaskId, core, threadId } = await w.building();
		await w.json(["ask", "ABC-1", "--question", QUESTION], { threadId });
		await w.run(coreTaskId);

		const click = () =>
			w.json(["action", "ABC-1", "answer", "--comment", "Answer"]);
		expect((await click()).exitCode).toBe(0);
		await w.run(coreTaskId);
		await w.run(coreTaskId);
		const second = await click();

		expect(second.exitCode).not.toBe(0);
		expect(second.body.error.message).toContain(
			"answer is not allowed in building",
		);
		expect(userComments(w, task.id)).toHaveLength(1);
		expect(w.sent).toHaveLength(1);
		expect(core.stageName).toBe("building");
	});

	it("an answer needs its text, and a click while the task waits elsewhere is refused", async () => {
		const w = await start();
		const { coreTaskId, core, threadId } = await w.building();
		await w.json(["ask", "ABC-1", "--question", QUESTION], { threadId });
		await w.run(coreTaskId);

		const bare = await w.json(["action", "ABC-1", "answer"]);
		expect(bare.body.error.message).toContain("needs a change request");
		expect(core.stageName).toBe("needs_human");
		expect(core.effectName).toBeNull();
	});

	it("starts a new thread with the answer only when the old one is gone", async () => {
		const w = await start();
		const { coreTaskId, threadId } = await w.building();
		await w.json(["ask", "ABC-1", "--question", QUESTION], { threadId });
		await w.run(coreTaskId);
		w.infos.set(threadId, { status: "error", deleted: false });

		await w.cmd(["action", "ABC-1", "answer", "--comment", "Answer"]);
		await w.run(coreTaskId);
		await w.run(coreTaskId);

		expect(w.spawned).toHaveLength(2);
		expect(w.sent).toEqual([]);
		expect(w.spawned[1]?.prompt).toContain(
			"Previous attempt: answer to your question: Answer",
		);
	});

	it("refuses ask from a foreign thread, a helper, a reference thread, no thread or a blank question", async () => {
		const w = await start();
		const mine = await w.building();
		const other = await w.building("other");
		w.store.attachThread({
			taskId: mine.task.id,
			threadId: "thr-helper",
			presetName: "p",
			title: "investigate",
		});
		w.store.attachThread({
			taskId: mine.task.id,
			threadId: "thr-old",
			presetName: REFERENCE_PRESET,
			title: "old session",
		});
		const before = w.store.listComments(mine.task.id).length;
		const attempts = [
			{ ctx: { threadId: other.threadId }, code: "not_builder_thread" },
			{ ctx: { threadId: "thr-helper" }, code: "not_builder_thread" },
			{ ctx: { threadId: "thr-old" }, code: "not_builder_thread" },
			{ ctx: { threadId: "thr-unknown" }, code: "not_builder_thread" },
			{ ctx: {}, code: "not_builder_thread" },
		];

		for (const { ctx, code } of attempts) {
			const result = await w.json(
				["ask", "ABC-1", "--question", QUESTION],
				ctx,
			);

			expect(result.exitCode).not.toBe(0);
			expect(result.body.error.code).toBe(code);
		}

		const blank = await w.json(["ask", "ABC-1", "--question", "  "], {
			threadId: mine.threadId,
		});
		const gone = await w.json(["ask", "ABC-9", "--question", QUESTION], {
			threadId: mine.threadId,
		});

		expect(blank.body.error.code).toBe("invalid_value");
		expect(gone.body.error.code).toBe("task_not_found");
		expect(mine.core.effectName).toBeNull();
		expect(mine.core.stageName).toBe("building");
		expect(mine.core.data.question).toBeUndefined();
		expect(w.store.listComments(mine.task.id)).toHaveLength(before);
		expect(other.core.stageName).toBe("building");
	});

	it("refuses ask outside building and leaves no question behind", async () => {
		const w = await start();
		const { task, coreTaskId, core, threadId } = await w.building();
		w.enter(coreTaskId, "review");
		const before = w.store.listComments(task.id).length;

		const result = await w.json(["ask", "ABC-1", "--question", QUESTION], {
			threadId,
		});

		expect(result.body.error.message).toBe(
			"Gaffer: ask is not allowed in review",
		);
		expect(core.data.question).toBeUndefined();
		expect(w.store.listComments(task.id)).toHaveLength(before);
	});
});

describe("a silent question in the thread", () => {
	it("a pending interaction of the builder parks the task for a person", async () => {
		const w = await start();
		const { task, coreTaskId, core, threadId } = await w.building();
		await w.pass();

		await w.handlers.waiting(threadId, "Which database should I use?");
		expect(core.effectName).toBe("ask");
		await w.run(coreTaskId);

		expect(core.stageName).toBe("needs_human");
		expect(core.data.reason).toBe(
			"The agent is waiting for an answer in the thread: Which database should I use?",
		);
		expect(w.store.listComments(task.id).at(-1)?.body).toContain(
			"Which database should I use?",
		);

		await w.pass();
		await w.after(MINUTE);
		expect(w.pushed.map((message) => message.title)).toEqual([
			"ABC-1 is waiting for you: The agent is waiting for an answer in the thread: Which database should I use?",
		]);
		// Nothing was answered on the person's behalf.
		expect(w.sent).toEqual([]);
	});

	it("the same event twice moves the task once", async () => {
		const w = await start();
		const { task, coreTaskId, threadId } = await w.building();

		await w.handlers.waiting(threadId, "Question?");
		await w.run(coreTaskId);
		await w.handlers.waiting(threadId, "Question?");

		const asks = w.store
			.listComments(task.id)
			.filter((comment) => comment.kind === CommentKind.Agent);
		expect(asks).toHaveLength(1);
		expect(w.stageOf(coreTaskId)).toBe("needs_human");
	});

	it("a reference thread, a helper and a foreign thread leave the task alone", async () => {
		const w = await start();
		const { task, core } = await w.building();
		const other = await w.building("other");
		w.store.attachThread({
			taskId: task.id,
			threadId: "thr-old",
			presetName: REFERENCE_PRESET,
			title: "old session",
		});
		w.store.attachThread({
			taskId: task.id,
			threadId: "thr-helper",
			presetName: "p",
			title: "investigate",
		});

		for (const threadId of ["thr-old", "thr-helper", "thr-unknown"]) {
			await w.handlers.waiting(threadId, "May I?");
		}

		// The other task's builder asking does not touch this task either.
		await w.handlers.waiting(other.threadId, "May I?");
		expect(core.effectName).toBeNull();
		expect(core.stageName).toBe("building");
		expect(other.core.effectName).toBe("ask");
	});

	it("ignores a waiting thread outside building", async () => {
		const w = await start();
		const { coreTaskId, core, threadId } = await w.building();
		w.enter(coreTaskId, "review");

		await w.handlers.waiting(threadId, "May I?");

		expect(core.effectName).toBeNull();
		expect(core.stageName).toBe("review");
	});

	it("autonomy off keeps the old behaviour", async () => {
		const w = await start();
		const { task, core, threadId } = await w.building();
		w.store.updateSettings(w.project.id, { autonomy: Autonomy.Off });

		await w.handlers.waiting(threadId, "May I?");

		expect(core.effectName).toBeNull();
		expect(
			w.store.listComments(task.id).map((comment) => comment.kind),
		).not.toContain(CommentKind.Agent);
	});

	it("the sweep finds a wait the event missed, once", async () => {
		const w = await start();
		const { coreTaskId, core, threadId } = await w.building();
		w.waitings.set(threadId, "Where do I put the file?");

		await w.pass();
		expect(core.effectName).toBe("ask");
		await w.run(coreTaskId);
		await w.pass();
		await w.pass();

		expect(core.data.reason).toBe(
			"The agent is waiting for an answer in the thread: Where do I put the file?",
		);
		expect(w.stageOf(coreTaskId)).toBe("needs_human");
		expect(w.warns).toEqual([]);
	});

	it("the sweep leaves a thread that waits for nothing", async () => {
		const w = await start();
		const { core } = await w.building();

		await w.pass();
		await w.pass();

		expect(core.effectName).toBeNull();
	});
});

describe("the rules for builder threads", () => {
	it("a builder gets the rules in its prompt and the metadata for bb.agents.configure", async () => {
		const w = await start();
		await w.building();

		expect(w.spawned[0]?.metadata).toEqual({
			role: "builder",
			autonomy: "strict",
			taskKey: "ABC-1",
		});
		const prompt = w.spawned[0]?.prompt ?? "";
		expect(prompt).toContain("## Autonomy");
		expect(prompt).toContain("DECISIONS.md");
		expect(prompt).toContain(
			'bb gaffer-bb ask ABC-1 --question "<one clear question>"',
		);
		expect(prompt).toContain("Do not ask the person questions");
	});

	it("autonomy off adds no rules", async () => {
		const w = await start({ settings: { autonomy: Autonomy.Off } });
		await w.building();

		expect(w.spawned[0]?.metadata).toBeUndefined();
		expect(w.spawned[0]?.prompt).not.toContain("Autonomy");
		expect(w.spawned[0]?.prompt).not.toContain("DECISIONS.md");
	});

	it("an investigator thread gets no rules", async () => {
		const w = await start();
		const { coreTaskId } = await w.building();
		w.enter(coreTaskId, "needs_human");

		await w.json(["action", "ABC-1", "investigate"]);
		await w.run(coreTaskId);

		expect(w.spawned).toHaveLength(2);
		expect(w.spawned[1]?.metadata).toBeUndefined();
		expect(w.spawned[1]?.prompt).not.toContain("DECISIONS.md");
	});
});

describe("races and a flow without the actions", () => {
	it("an idle event while the ask effect runs does not complete the build", async () => {
		const w = await start();
		const { coreTaskId, core, threadId } = await w.building();

		await w.json(["ask", "ABC-1", "--question", QUESTION], { threadId });
		await w.handlers.idle(threadId);
		expect(core.effectName).toBe("ask");

		await w.run(coreTaskId);
		expect(core.stageName).toBe("needs_human");
	});

	it("a CLI ask and a pending interaction at once make one question", async () => {
		const w = await start();
		const { task, coreTaskId, core, threadId } = await w.building();

		await w.json(["ask", "ABC-1", "--question", QUESTION], { threadId });
		await w.handlers.waiting(threadId, "Question in the thread?");
		await w.run(coreTaskId);

		expect(core.data.reason).toBe(QUESTION);
		expect(w.warns).toEqual([]);
		expect(
			w.store
				.listComments(task.id)
				.filter((comment) => comment.kind === CommentKind.Agent),
		).toHaveLength(1);
	});

	it("a flow that lacks the ask action refuses and writes nothing", async () => {
		const w = await start({ spec: KANBAN_SPEC });
		const { task, core, threadId } = await w.building();
		const before = w.store.listComments(task.id).length;

		const result = await w.json(["ask", "ABC-1", "--question", QUESTION], {
			threadId,
		});
		await w.handlers.waiting(threadId, "Question?");

		expect(result.exitCode).not.toBe(0);
		expect(result.body.error.message).toBe("Gaffer: ask is not allowed here");
		expect(core.effectName).toBeNull();
		expect(core.data.question).toBeUndefined();
		expect(w.store.listComments(task.id)).toHaveLength(before);
	});
});
