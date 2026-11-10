import { afterEach, describe, expect, it } from "vitest";
import { evalWorld, startBuild } from "../../test/sim/evaluate-world.js";
import type { World } from "../../test/sim/review-world.js";
import { CommentKind, QuestionSource } from "../store/index.js";
import { type AnswerDeps, answerQuestion, Delivery } from "./answer.js";

let current: World | undefined;

afterEach(() => current?.reset());

const setup = async (blocking = false) => {
	const w = await evalWorld();

	current = w;

	const thread = await startBuild(w);
	const changes: number[] = [];
	const deps: AnswerDeps = {
		store: w.store,
		engine: () => w.engine,
		threads: w.threads,
		changed: () => changes.push(changes.length),
	};
	const ask = (over: { blocking?: boolean; question?: string } = {}) =>
		w.store.addOwnerQuestion({
			taskId: w.task.id,
			question: over.question ?? "Which region should the job run in?",
			blocking: over.blocking ?? blocking,
			source: QuestionSource.Builder,
		});

	return { w, thread, deps, changes, ask };
};

const send = (deps: AnswerDeps, id: number, answer = "eu-west") =>
	answerQuestion(deps, { id, answer, author: "You" });

const userComments = (w: World) =>
	w.store
		.listComments(w.task.id)
		.filter((comment) => comment.kind === CommentKind.User);

describe("an answer to a question of a task whose builder works now", () => {
	it("goes into the live thread, is stored and kept as a comment, and parks nothing", async () => {
		const { w, thread, deps, ask, changes } = await setup();
		const asked = ask();
		const result = await send(deps, asked.id);

		expect(result).toMatchObject({
			ok: true,
			delivery: Delivery.Live,
			note: null,
		});
		expect(w.sent).toEqual([
			{
				threadId: thread,
				text: expect.stringContaining(
					`question #${asked.id} (Which region should the job run in?): eu-west`,
				),
			},
		]);
		expect(w.store.getOwnerQuestion(asked.id)).toMatchObject({
			answer: "eu-west",
		});
		expect(userComments(w).at(-1)?.body).toBe(
			`Re question #${asked.id} (Which region should the job run in?): eu-west`,
		);
		expect(w.core.stageName).toBe("building");
		expect(changes.length).toBeGreaterThan(0);
	});

	it("falls back to the next round, with a note, when the thread cannot be reached", async () => {
		const { w, deps, ask } = await setup();
		const asked = ask();

		w.threads.send = async () => {
			throw new Error("bb is down");
		};

		const result = await send(deps, asked.id);

		expect(result).toMatchObject({
			ok: true,
			delivery: Delivery.NextRound,
			note: expect.stringContaining("bb is down"),
		});
		expect(w.store.getOwnerQuestion(asked.id)?.answer).toBe("eu-west");
	});

	it("does not steer a thread that is dead, deleted or in an error state", async () => {
		const { w, thread, deps, ask } = await setup();
		const first = ask();

		w.infos.set(thread, { status: "error", deleted: false });
		expect(await send(deps, first.id)).toMatchObject({
			delivery: Delivery.NextRound,
		});

		const second = ask({ question: "Another?" });

		w.infos.set(thread, { status: "idle", deleted: true });
		expect(await send(deps, second.id)).toMatchObject({
			delivery: Delivery.NextRound,
		});
		expect(w.sent).toEqual([]);
	});

	it("does not steer a builder thread while the task is in a stage where somebody else works (the evaluator)", async () => {
		const { w, deps, ask } = await setup();
		const asked = ask();

		w.fake.enter(w.coreTaskId, "evaluating");

		expect(await send(deps, asked.id)).toMatchObject({
			ok: true,
			delivery: Delivery.NextRound,
		});
		expect(w.sent).toEqual([]);
	});

	it("is stored for the next round while the engine is still starting", async () => {
		const { w, deps, ask } = await setup();
		const asked = ask();
		const result = await send({ ...deps, engine: () => null }, asked.id);

		expect(result).toMatchObject({
			ok: true,
			delivery: Delivery.NextRound,
			note: expect.stringContaining("engine is starting"),
		});
		expect(w.sent).toEqual([]);
	});
});

describe("an answer to a blocking question of a parked task", () => {
	const park = (w: World) => {
		w.fake.enter(w.coreTaskId, "needs_human");
		w.fake.hooks.finish(w.coreTaskId);
	};

	it("resumes the task through the flow's own answer action, which closes the question", async () => {
		const { w, deps, ask } = await setup(true);
		const asked = ask();

		park(w);

		const result = await send(deps, asked.id, "Use eu-west");

		expect(result).toMatchObject({
			ok: true,
			delivery: Delivery.Resumed,
			note: null,
		});
		expect(w.core.effectName).toBe("answer");

		await w.settle();

		expect(w.core.stageName).toBe("building");
		expect(w.core.data).toMatchObject({
			reason: expect.stringContaining("Use eu-west"),
			question: null,
		});
		expect(w.sent).toEqual([]);
		expect(w.store.getOwnerQuestion(asked.id)?.answer).toBe("Use eu-west");
	});

	it("waits for the last of several blocking questions before it resumes the task", async () => {
		const { w, deps, ask } = await setup(true);
		const first = ask();
		const second = ask({ question: "And which bucket?" });

		park(w);

		expect(await send(deps, first.id, "eu-west")).toMatchObject({
			delivery: Delivery.NextRound,
			note: null,
		});
		expect(w.core.effectName).toBeNull();
		expect(w.core.stageName).toBe("needs_human");

		expect(await send(deps, second.id, "reports")).toMatchObject({
			delivery: Delivery.Resumed,
		});
		expect(w.core.effectName).toBe("answer");
	});

	it("keeps the answer and says why when the stage has no answer action", async () => {
		const { w, deps, ask } = await setup(true);
		const asked = ask();

		w.fake.enter(w.coreTaskId, "evaluating");
		w.fake.hooks.finish(w.coreTaskId);

		const result = await send(deps, asked.id);

		expect(result).toMatchObject({
			ok: true,
			delivery: Delivery.NextRound,
			note: expect.stringContaining("could not be resumed"),
		});
		expect(w.store.getOwnerQuestion(asked.id)?.answer).toBe("eu-west");
	});

	it("a non-blocking question of a parked task never resumes it", async () => {
		const { w, deps, ask } = await setup(false);
		const asked = ask();

		park(w);

		expect(await send(deps, asked.id)).toMatchObject({
			delivery: Delivery.NextRound,
		});
		expect(w.core.effectName).toBeNull();
		expect(w.core.stageName).toBe("needs_human");
	});
});

describe("the next round reads the answers", () => {
	it("a fresh builder round's start prompt carries the answers stored while nobody was listening", async () => {
		const { w, thread, deps, ask } = await setup();
		const asked = ask();

		w.infos.set(thread, { status: "idle", deleted: false });
		w.fake.enter(w.coreTaskId, "evaluating");
		await send(deps, asked.id, "eu-west");

		w.fake.enter(w.coreTaskId, "building");

		const before = w.spawned.length;
		const next = await startBuild(w);
		const prompt = w.spawned[before]?.prompt ?? "";

		expect(next).not.toBe(thread);
		expect(prompt).toContain("## Answers from the owner");
		expect(prompt).toContain(
			`Question #${asked.id}: Which region should the job run in?\n  Answer: eu-west`,
		);
	});

	it("a round with no answers has no such section", async () => {
		const { w, ask } = await setup();

		ask();

		expect(w.spawned.at(-1)?.prompt ?? "").not.toContain(
			"Answers from the owner",
		);
	});
});

describe("refusals", () => {
	it("refuses a blank answer, an unknown question, another task's question and a second answer", async () => {
		const { w, deps, ask } = await setup();
		const asked = ask();
		const other = w.store.createTask({
			projectId: w.project.id,
			title: "other",
		});

		expect(await send(deps, asked.id, "   ")).toEqual({
			ok: false,
			reason: "the answer must not be blank",
		});
		expect(await send(deps, 9999)).toEqual({
			ok: false,
			reason: "there is no question #9999 on this task",
		});
		expect(
			await answerQuestion(deps, {
				id: asked.id,
				answer: "x",
				author: "You",
				taskId: other.id,
			}),
		).toEqual({
			ok: false,
			reason: `there is no question #${asked.id} on this task`,
		});
		expect(w.store.getOwnerQuestion(asked.id)?.answer).toBeNull();

		expect(await send(deps, asked.id)).toMatchObject({ ok: true });
		expect(await send(deps, asked.id, "again")).toEqual({
			ok: false,
			reason: `question #${asked.id} was answered already`,
		});
		expect(w.store.getOwnerQuestion(asked.id)?.answer).toBe("eu-west");
		expect(w.sent).toHaveLength(1);
	});

	it("cuts a very long answer", async () => {
		const { w, deps, ask } = await setup();
		const asked = ask();

		await send(deps, asked.id, "x".repeat(5000));

		expect(w.store.getOwnerQuestion(asked.id)?.answer?.length).toBeLessThan(
			4100,
		);
	});
});
