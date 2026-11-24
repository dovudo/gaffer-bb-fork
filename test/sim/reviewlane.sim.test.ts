import { afterEach, describe, expect, it } from "vitest";
import { evaluateEffectWith } from "../../src/effects/evaluate.js";
import { evaluateParams } from "../../src/effects/params.js";
import { reportOf } from "../../src/evaluator/fixtures.js";
import { recordEvaluatorQuestion } from "../../src/owner-questions/index.js";
import { fakeContext } from "../fakes/context.js";
import { replayContext, stopMessage } from "../fakes/replay-context.js";
import { InterruptAt } from "../fakes/replay-types.js";
import {
	evaluate,
	evaluatorClock,
	evalWorld,
	PARAMS,
	startBuild,
} from "./evaluate-world.js";
import type { World } from "./review-world.js";

// The check before Review at the evaluator's `done` (ADR 0083), on the real claude-sol.v8 flow: checks and the AI
// review ran green on the fake git's HEAD (evalWorld), the evaluator judges that same commit.
let current: World | undefined;

afterEach(() => current?.reset());

const world = async () => {
	current = await evalWorld();
	await startBuild(current);

	return current;
};

const done = (over: Record<string, unknown> = {}) => ({
	calls: [reportOf(["passed", "passed"], over)],
});
const returnComments = (w: World) =>
	w.comments.filter((comment) =>
		comment.body.startsWith("Не прошла проверку перед Review"),
	);
const notice = (w: World) => w.store.getReviewReturn(w.task.id);

describe("the check before Review passes", () => {
	it("a clean done goes on by the flow's route and keeps the commit for the card, with no notice", async () => {
		const w = await world();
		const { result, data } = await evaluate(w, [done()]);

		expect(result.goto).toBe("approval");
		expect(data.preCheck).toEqual({ sha: "abc1234567", caveats: [] });
		expect(data.judgedDone).toEqual({ sha: "abc1234567" });
		expect(notice(w)).toBeUndefined();
		expect(returnComments(w)).toEqual([]);
	});

	it("an open gate is a caveat, not a failure: the task enters Review for the owner's step", async () => {
		const w = await world();
		const { result, data } = await evaluate(w, [done({ gate: true })]);

		expect(result.goto).toBe("review");
		expect(data.preCheck?.caveats).toEqual([
			"нужен ваш шаг: evaluator отметил действие, которое делаете вы",
		]);
	});

	it("marks the flow does not have do not block: no AI review in the flow", async () => {
		const w = await world();

		w.core.data = { ...w.core.data, aiVerdict: null };
		w.effectPorts.marksApply = () => ({ ai: false, evaluator: true });

		expect((await evaluate(w, [done()])).result.goto).toBe("approval");
	});

	it("a done that completes by itself (auto, ADR 0056) is not checked: it does not enter Review", async () => {
		const w = await world();

		w.core.data = { ...w.core.data, aiVerdict: null };

		const { result } = await evaluate(w, [done()], {
			auto: "merging",
			autoComplete: true,
		});

		expect(result.goto).toBe("merging");
	});
});

describe("the check before Review fails: back to work, a notice, a round", () => {
	it.each([
		[
			"a red check",
			(w: World) => {
				const review = w.core.data.review;

				w.core.data = {
					...w.core.data,
					...(review
						? {
								review: {
									...review,
									verify: [{ name: "test", ok: false, output: "" }],
								},
							}
						: {}),
				};
			},
			"проверки не зелёные на abc1234",
		],
		[
			"an AI review of another commit",
			(w: World) => {
				w.core.data = {
					...w.core.data,
					aiVerdict: { sha: "0ld0ld0", verdict: "passed" },
				};
			},
			"AI review не пройден для abc1234",
		],
		[
			"checks of another commit than the evaluator judged",
			(w: World) => {
				const review = w.core.data.review;

				w.core.data = {
					...w.core.data,
					...(review ? { review: { ...review, reviewedSha: "0ld0ld0" } } : {}),
					aiVerdict: { sha: "0ld0ld0", verdict: "passed" },
				};
			},
			"evaluator смотрел abc1234, а проверки — 0ld0ld0",
		],
	])("on %s", async (_name, spoil, reason) => {
		const w = await world();

		spoil(w);

		const { result, data } = await evaluate(w, [done()]);

		expect(result.goto).toBe("building");
		expect(data.evalRound).toBe(1);
		expect(data.evalNext).toContain(reason);
		expect(data.preCheck).toBeUndefined();
		expect(data.judgedDone).toBeUndefined();
		expect(notice(w)).toMatchObject({
			reason,
			round: 2,
			maxRounds: 6,
			returns: 1,
		});
		expect(returnComments(w).map((comment) => comment.body)).toEqual([
			`Не прошла проверку перед Review: ${reason}. Возвращена в работу, круг 2/6`,
		]);
	});

	it("done with drift never reaches the check: the evaluator's tool refuses it (the gate's drift rule is a second guard)", async () => {
		const w = await world();
		const { result } = await evaluate(w, [
			done({ drift: "major", driftNote: "deploy.sh" }),
		]);

		expect(result.goto).toBe("needs_human");
		expect(notice(w)).toBeUndefined();
	});

	it("on a blocking question asked while the evaluator worked (a race)", async () => {
		const w = await world();

		// The port is read inside the check's step, just before the questions: the owner's queue gets one then.
		w.effectPorts.marksApply = () => {
			recordEvaluatorQuestion(w.store, w.task.id, "Which inbox?", true);

			return { ai: true, evaluator: true };
		};

		const { result } = await evaluate(w, [done()]);

		expect(result.goto).toBe("building");
		expect(notice(w)?.reason).toBe("открыт блокирующий вопрос");
	});

	it("a second return counts twice, and a pass clears the notice", async () => {
		const w = await world();

		w.core.data = { ...w.core.data, aiVerdict: null };
		await evaluate(w, [done()], {}, [], 1);
		await startBuild(w);
		await evaluate(w, [done()], {}, [], 2);

		expect(notice(w)).toMatchObject({ returns: 2, round: 3 });

		w.core.data = {
			...w.core.data,
			aiVerdict: { sha: "abc1234567", verdict: "passed" },
		};
		await startBuild(w);

		expect((await evaluate(w, [done()], {}, [], 3)).result.goto).toBe(
			"approval",
		);
		expect(notice(w)).toBeUndefined();
	});

	it("the last round goes to the owner (Needs you), with no notice", async () => {
		const w = await world();

		w.core.data = { ...w.core.data, aiVerdict: null, evalRound: 5 };

		const { result, data } = await evaluate(w, [done()]);

		expect(result.goto).toBe("needs_human");
		expect(data.reason).toBe(
			"Не прошла проверку перед Review: AI review не пройден для abc1234. Круги исчерпаны (6/6)",
		);
		expect(notice(w)).toBeUndefined();
	});

	it("without the port every mark counts: nothing passes for want of the flow", async () => {
		const w = await world();

		w.core.data = { ...w.core.data, aiVerdict: null };
		delete w.effectPorts.marksApply;

		expect((await evaluate(w, [done()])).result.goto).toBe("building");
	});
});

describe("replay and restart", () => {
	it("a replay of a failed check routes the same way with one notice and one comment", async () => {
		const w = await world();

		w.core.data = { ...w.core.data, aiVerdict: null };

		const effect = evaluateEffectWith(evaluatorClock(w, [done()]))(
			w.effectPorts,
			evaluateParams.parse(PARAMS),
		);
		const context = fakeContext(w.core.data);
		const first = await effect.run(context);
		const second = await effect.run(context.rerun());

		expect(second.goto).toBe(first.goto);
		expect(first.goto).toBe("building");
		expect(notice(w)?.returns).toBe(1);
		expect(returnComments(w)).toHaveLength(1);
	});

	it.each(["evaluate: pre-review", "evaluate: return notice"])(
		"a crash inside %s: the next launch counts the return once",
		async (name) => {
			const w = await world();

			w.core.data = { ...w.core.data, aiVerdict: null };

			const launch = (
				checkpoints: Parameters<typeof replayContext>[2],
				stored: Parameters<typeof replayContext>[3],
			) => {
				const replay = replayContext(
					w.core.data,
					"launch-1",
					checkpoints,
					stored,
				);
				const effect = evaluateEffectWith(evaluatorClock(w, [done()]))(
					w.effectPorts,
					evaluateParams.parse(PARAMS),
				);

				return { replay, done: effect.run(replay.context) };
			};
			const stop = { name, at: InterruptAt.After };
			const first = launch([stop], []);

			await expect(first.done).rejects.toThrow(stopMessage(stop));

			const second = launch([], first.replay.stored);

			expect((await second.done).goto).toBe("building");
			expect(notice(w)?.returns).toBe(1);
			expect(returnComments(w)).toHaveLength(1);
		},
	);
});

describe("the decision packet's words from the evaluator (ADR 0084)", () => {
	it("keeps the hand-check steps, what was not checked and the risky files of a clean done for the card", async () => {
		const w = await world();
		const howToCheck = [
			{
				step: "Открыть /reports под demo@example.com",
				expected: "отчёт за сегодня есть",
			},
			{ step: "Открыть журнал отправок", expected: "одна запись, статус sent" },
		];
		const { data } = await evaluate(w, [
			done({
				howToCheck,
				unchecked: ["первая настоящая отправка команде"],
				risks: [{ file: "src/report/send.ts", why: "отправка людям" }],
			}),
		]);

		expect(data.preCheck).toEqual({
			sha: "abc1234567",
			caveats: [],
			howToCheck,
			unchecked: ["первая настоящая отправка команде"],
			risks: [{ file: "src/report/send.ts", why: "отправка людям" }],
		});
	});

	it("an older report without them leaves them out, and a return keeps none", async () => {
		const w = await world();

		expect((await evaluate(w, [done()])).data.preCheck).toEqual({
			sha: "abc1234567",
			caveats: [],
		});

		const back = await world();

		back.core.data = { ...back.core.data, aiVerdict: null };

		const { data } = await evaluate(back, [
			done({
				howToCheck: [
					{ step: "a", expected: "b" },
					{ step: "c", expected: "d" },
				],
			}),
		]);

		expect(data.preCheck).toBeUndefined();
	});
});
