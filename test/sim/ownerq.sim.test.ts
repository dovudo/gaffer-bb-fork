import { afterEach, describe, expect, it } from "vitest";
import { readContract } from "../../src/contract/index.js";
import { reportOf } from "../../src/evaluator/fixtures.js";
import { StageName } from "../../src/flow/index.js";
import { createNotifier, NotifyMode } from "../../src/notify/index.js";
import {
	answerQuestion,
	Delivery,
	digestQuestions,
	recordBuilderQuestion,
} from "../../src/owner-questions/index.js";
import { CommentKind, QuestionSource } from "../../src/store/index.js";
import {
	evaluate,
	evaluatorComments,
	evalWorld,
	giveContract,
	pivotNext,
	startBuild,
} from "./evaluate-world.js";
import type { World } from "./review-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const world = async (options: Parameters<typeof evalWorld>[0] = {}) => {
	current = await evalWorld(options);

	return current;
};

const REGION = "Which region should the job run in?";

// An owner verdict as the evaluator reports it: c1 passed, c2 still to do.
const owner = (over: Record<string, unknown> = {}) =>
	reportOf(["passed", "failed"], {
		verdict: "owner",
		question: REGION,
		next: "make c2 render (c2)",
		blocking: false,
		...over,
	});

const answerDeps = (w: World) => ({
	store: w.store,
	engine: () => w.engine,
	threads: w.threads,
	changed: () => {},
});

const statuses = (w: World) =>
	readContract(w.store, w.task.id)?.criteria.map((item) => item.status);

const park = (w: World) => {
	w.fake.enter(w.coreTaskId, StageName.NeedsHuman);
	w.fake.hooks.finish(w.coreTaskId);
};

describe("a question that does not block", () => {
	it("is recorded, the loop goes on with the remaining criteria and the next round is a fresh thread", async () => {
		const w = await world();
		const first = await startBuild(w);
		const { result, data } = await evaluate(w, [{ calls: [owner()] }]);

		// Not parked: the same route as a continue, the round counted, the instructions kept.
		expect(result.goto).toBe("building");
		expect(data).toMatchObject({
			evalRound: 1,
			evalNext: "make c2 render (c2)",
		});
		expect(statuses(w)).toEqual(["passed", "failed"]);

		const queue = w.store.listOwnerQuestions(w.task.id);

		expect(queue).toEqual([
			expect.objectContaining({
				question: REGION,
				blocking: false,
				source: QuestionSource.Evaluator,
				answer: null,
			}),
		]);
		expect(evaluatorComments(w)[0]?.body).toContain(
			`Question #${queue[0]?.id} for the owner (does not block, the work goes on): ${REGION}`,
		);

		// The loop really goes on: another builder thread, started without an answer section.
		w.fake.enter(w.coreTaskId, "building");

		const before = w.spawned.length;
		const second = await startBuild(w);

		expect(second).not.toBe(first);
		expect(w.spawned[before]?.prompt).toContain("Criteria still to do");
		expect(w.spawned[before]?.prompt).not.toContain("Answers from the owner");
	});

	it("keeps the options and the recommendation of the verdict for the decision card (ADR 0068)", async () => {
		const w = await world();

		await startBuild(w);
		await evaluate(w, [
			{
				calls: [
					owner({
						context: "Нужен регион.",
						options: [
							{ label: "eu-west", consequence: "ближе" },
							{ label: "us-east", consequence: "дешевле" },
						],
						recommended: 2,
						why: "цена",
					}),
				],
			},
		]);

		expect(w.store.listOwnerQuestions(w.task.id)[0]?.brief).toEqual({
			context: "Нужен регион.",
			options: [
				{ label: "eu-west", consequence: "ближе" },
				{ label: "us-east", consequence: "дешевле" },
			],
			recommended: 1,
			why: "цена",
		});
	});

	it("an evaluator that repeats the same open question next round adds no second row", async () => {
		const w = await world();

		await startBuild(w);
		await evaluate(w, [{ calls: [owner()] }]);
		await evaluate(w, [
			{
				calls: [
					owner({
						next: pivotNext("c2"),
					}),
				],
			},
		]);

		expect(w.store.listOwnerQuestions(w.task.id)).toHaveLength(1);
	});
});

describe("a blocking question", () => {
	it("stops the task for the person, as an owner verdict always did", async () => {
		const w = await world();

		await startBuild(w);

		const { result, data } = await evaluate(w, [
			{ calls: [owner({ blocking: true, next: null })] },
		]);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(data.reason).toBe(`Evaluator needs you: ${REGION}`);
		expect(w.store.listOwnerQuestions(w.task.id)).toEqual([
			expect.objectContaining({ blocking: true, answer: null }),
		]);
		expect(evaluatorComments(w)[0]?.body).toContain(
			`for the owner (blocks the task): ${REGION}`,
		);
	});

	it("an owner verdict that does not say blocking blocks (the default)", async () => {
		const w = await world();

		await startBuild(w);

		const bare = reportOf(["passed", "failed"], {
			verdict: "owner",
			question: REGION,
		});
		const { result } = await evaluate(w, [{ calls: [bare] }]);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(w.store.listOwnerQuestions(w.task.id)[0]?.blocking).toBe(true);
	});
});

describe("done while a question is open", () => {
	it("is refused for a blocking question; the evaluator then stops the task with its own", async () => {
		const w = await world();

		await startBuild(w);
		w.store.addOwnerQuestion({
			taskId: w.task.id,
			question: "Is the staging key allowed in production?",
			blocking: true,
			source: QuestionSource.Builder,
		});

		const { result, seen } = await evaluate(w, [
			{ calls: [reportOf(), owner({ blocking: true, next: null })] },
		]);

		expect(seen[0]?.result.ok === false && seen[0].result.error).toContain(
			"question #1 to the owner is still unanswered and blocks the task",
		);
		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(statuses(w)).toEqual(["passed", "failed"]);
	});

	it("is allowed again once the question is answered", async () => {
		const w = await world();

		await startBuild(w);

		const asked = w.store.addOwnerQuestion({
			taskId: w.task.id,
			question: "Is the staging key allowed in production?",
			blocking: true,
			source: QuestionSource.Builder,
		});

		await answerQuestion(answerDeps(w), {
			id: asked.id,
			answer: "No, use the prod key",
			author: "You",
		});

		const { result, seen } = await evaluate(w, [{ calls: [reportOf()] }]);

		expect(seen[0]?.result.ok).toBe(true);
		expect(result.goto).toBe("approval");
	});

	it("is refused for a question about a criterion only the owner can confirm, not for a loose one", async () => {
		const w = await world({ contract: false });

		giveContract(w, (draft) => ({
			...draft,
			criteria: [
				...draft.criteria,
				{
					id: "c3",
					text: "The owner likes the wording",
					check: { kind: "owner", how: "ask the owner" },
				},
			],
		}));
		await startBuild(w);

		const loose = w.store.addOwnerQuestion({
			taskId: w.task.id,
			question: "Should the log be kept for 30 days?",
			blocking: false,
			source: QuestionSource.Builder,
		});
		const done = {
			...reportOf(),
			criteria: [
				...reportOf().criteria,
				{ id: "c3", status: "pending", evidence: null },
			],
		};

		// A loose open question does not hold the task back.
		expect((await evaluate(w, [{ calls: [done] }])).seen[0]?.result.ok).toBe(
			true,
		);

		w.store.answerOwnerQuestion(loose.id, "yes");
		w.store.addOwnerQuestion({
			taskId: w.task.id,
			question: "Is the wording of c3 acceptable?",
			blocking: false,
			source: QuestionSource.Evaluator,
		});

		const tied = await evaluate(w, [
			{ calls: [done, owner({ blocking: true, next: null })] },
		]);

		expect(
			tied.seen[0]?.result.ok === false && tied.seen[0].result.error,
		).toContain("is about c3, which is not passed");
	});
});

describe("the answer resumes the task", () => {
	it("a blocking question of a parked task goes through the answer action, the new round reads it and done is accepted", async () => {
		const w = await world();

		await startBuild(w);
		await evaluate(w, [{ calls: [owner({ blocking: true, next: null })] }]);
		park(w);

		const [asked] = w.store.listOwnerQuestions(w.task.id);
		const result = await answerQuestion(answerDeps(w), {
			id: asked?.id ?? 0,
			answer: "eu-west",
			author: "You",
		});

		expect(result).toMatchObject({ ok: true, delivery: Delivery.Resumed });
		expect(w.core.effectName).toBe("answer");

		await w.settle();

		expect(w.core.stageName).toBe("building");
		expect(w.core.effectName).toBe("build");

		const before = w.spawned.length;

		await w.settle();

		const prompt = w.spawned[before]?.prompt ?? "";

		expect(prompt).toContain("## Answers from the owner");
		expect(prompt).toContain(
			`Question #${asked?.id}: ${REGION}\n  Answer: eu-west`,
		);

		// The builder has worked; the evaluator is no longer held back by the question.
		const finished = await evaluate(w, [{ calls: [reportOf()] }]);

		expect(finished.seen[0]?.result.ok).toBe(true);
		expect(finished.result.goto).toBe("approval");
	});

	it("an answer given through the flow's own answer button closes the blocking question too", async () => {
		const w = await world();

		await startBuild(w);
		await evaluate(w, [{ calls: [owner({ blocking: true, next: null })] }]);
		park(w);
		w.store.addComment({
			taskId: w.task.id,
			kind: CommentKind.User,
			authorName: "You",
			body: "Use eu-west",
		});
		w.core.effectName = "answer";
		await w.settle();

		expect(w.store.listOwnerQuestions(w.task.id)[0]?.answer).toBe(
			"Use eu-west",
		);
		expect(w.core.stageName).toBe("building");
	});

	it("a non-blocking question is answered into the live thread of the running builder", async () => {
		const w = await world();
		const builder = await startBuild(w);
		const recorded = recordBuilderQuestion(
			w.store,
			w.store.getTaskById(w.task.id) ?? w.task,
			REGION,
			builder,
		);

		expect(recorded.ok).toBe(true);

		const result = await answerQuestion(answerDeps(w), {
			id: recorded.ok ? recorded.question.id : 0,
			answer: "eu-west",
			author: "You",
		});

		expect(result).toMatchObject({ ok: true, delivery: Delivery.Live });
		expect(w.sent.at(-1)).toMatchObject({ threadId: builder });
		expect(w.sent.at(-1)?.text).toContain("eu-west");
		expect(w.core.stageName).toBe("building");
	});
});

describe("the digest", () => {
	const MINUTE = 60_000;

	const rig = (w: World) => {
		const sent: { title: string; body: string }[] = [];
		const state = { now: 50_000_000 };
		const notifier = createNotifier({
			db: w.db,
			send: async (message) => {
				sent.push(message);
			},
			mode: async () => NotifyMode.Attention,
			now: () => state.now,
			warn: () => {},
			questions: () => digestQuestions(w.store),
		});
		// One projection pass over the world's task, then the end of the pass.
		const pass = async (ms = 0) => {
			state.now += ms;
			notifier.task({
				taskId: w.task.id,
				key: w.task.key,
				title: w.task.title,
				stage: w.core.stageName,
				counter: w.core.counter,
				attention: false,
				reason: null,
				selfHealing: false,
			});
			await notifier.pass();
		};

		return { sent, pass };
	};

	it("goes out once for the questions of several rounds, and not again within six hours", async () => {
		const w = await world();
		const { sent, pass } = rig(w);

		await pass();
		await startBuild(w);
		await evaluate(w, [{ calls: [owner()] }]);
		w.store.addOwnerQuestion({
			taskId: w.task.id,
			question: "And the bucket?",
			blocking: false,
			source: QuestionSource.Builder,
		});

		await pass();
		await pass(59_000);
		expect(sent).toEqual([]);

		await pass(1_000);
		expect(sent).toEqual([
			{
				title: "2 questions wait for you (ABC-1)",
				body: "/plugins/gaffer-bb/all/board",
			},
		]);

		for (const minutes of [1, 30, 120, 200]) {
			await pass(minutes * MINUTE);
		}

		expect(sent).toHaveLength(1);
	});

	it("does not announce a blocking question a second time: its stage already did", async () => {
		const w = await world();
		const { sent, pass } = rig(w);

		await pass();
		await startBuild(w);
		await evaluate(w, [{ calls: [owner({ blocking: true, next: null })] }]);
		await pass();
		await pass(2 * MINUTE);

		expect(sent).toEqual([]);
	});

	it("says nothing about questions that were answered", async () => {
		const w = await world();
		const { sent, pass } = rig(w);

		await pass();
		await startBuild(w);

		const asked = w.store.addOwnerQuestion({
			taskId: w.task.id,
			question: REGION,
			blocking: false,
			source: QuestionSource.Builder,
		});

		await pass();
		w.store.answerOwnerQuestion(asked.id, "eu-west");
		await pass(5 * MINUTE);

		expect(sent).toEqual([]);
	});
});
