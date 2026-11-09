import { afterEach, describe, expect, it, vi } from "vitest";
import { createE2e, type E2e, MINUTE, V6 } from "./e2e-world.js";

// Every stage that starts an effect has a way out, and an effect that threw is seen by a person (ADR 0013:
// after an exception the core keeps the task where it is, with `lastError`, and never starts the effect again).
vi.setConfig({ testTimeout: 30_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const KEY = "ABC-1";

// One task of the project, started; the core's failures are recorded like the core records them.
const single = async (options?: Parameters<typeof createE2e>[0]) => {
	w = createE2e({ flow: V6, ...options });
	w.world.coreFails = true;
	await w.pass();
	w.task("Add sum");
	await w.act(KEY, "plan");
	await w.act(KEY, "start");
};
const built = async (key = KEY, tokens = 1000) => {
	w.agentCommit(key);
	await w.agentIdle(key, tokens);
};
const parkComments = () =>
	w.systemOf(KEY).filter((body) => body.includes("crashed:"));
const lastError = () => w.coreOf(KEY).lastError;
const rowOf = async () => {
	const rows = (await w.board.board({
		trackerId: w.project.id,
	})) as unknown as {
		key: string;
		effectError?: { effect: string; message: string } | null;
	}[];

	return rows.find((row) => row.key === KEY);
};
const detailOf = () => w.board.task({ key: KEY });

describe("an exception in gate (approval)", () => {
	it("parks the task with the reason, one comment, one notification; the error is on the card and in the detail", async () => {
		await single();
		w.world.beforeEffect = async (name) => {
			if (name === "gate") {
				w.world.execThrows = {
					match: "rev-parse --verify",
					message: "fatal: unable to read the repository",
				};
			}
		};
		await built();

		const reason = "Effect gate crashed: fatal: unable to read the repository";

		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY)).toMatchObject({
			reason,
			effectError: {
				effect: "gate",
				message: "fatal: unable to read the repository",
			},
		});
		// The core's own record stays, and is not parked for again.
		expect(lastError()).toEqual({
			message: "fatal: unable to read the repository",
			effectName: "gate",
		});
		expect(parkComments()).toEqual([
			`Gaffer: ${reason}; the task is waiting for your decision`,
		]);
		expect(w.ghCreates()).toBe(0);
		expect(w.pushes()).toBe(0);

		await w.time(MINUTE);
		expect(w.pushed.map((message) => message.title)).toEqual([
			`${KEY} is waiting for you: ${reason}`,
		]);
		expect((await rowOf())?.effectError).toEqual({
			effect: "gate",
			message: "fatal: unable to read the repository",
		});
		expect((await detailOf()).effectError).toEqual({
			effect: "gate",
			message: "fatal: unable to read the repository",
		});
		expect(await w.board.attention()).toMatchObject({ needsHuman: 1 });
	});

	it("passes over the same state again and again without parking a second time", async () => {
		await single();
		w.world.throwIn.set("gate", ["boom"]);
		await built();

		expect(w.stageOf(KEY)).toBe("needs_human");

		const counter = w.coreOf(KEY).counter;

		for (let index = 0; index < 4; index += 1) {
			w.restart();
			await w.time(MINUTE);
		}

		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.coreOf(KEY).counter).toBe(counter);
		expect(parkComments()).toHaveLength(1);
		expect(w.pushed).toHaveLength(1);
	});
});

describe("an exception in openPr", () => {
	it("parks; 'Reopen PR' opens the PR, the stale error is neither shown nor parked for again", async () => {
		await single();
		w.world.throwIn.set("openPr", ["gh is not installed"]);
		await built();

		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).reason).toBe(
			"Effect openPr crashed: gh is not installed",
		);
		expect(w.ghCreates()).toBe(0);

		expect((await w.act(KEY, "prRetry")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("pr_open");
		expect(w.ghCreates()).toBe(1);
		// Leaving needs_human drops the park's mark; the success of the same effect cleared lastError.
		expect(w.dataOf(KEY).effectError ?? null).toBeNull();
		expect(lastError()).toBeNull();
		expect((await rowOf())?.effectError).toBeNull();
		expect(parkComments()).toHaveLength(1);
	});

	it("fails twice in a row: parked twice, one comment and one hand-over each, then opens", async () => {
		await single();
		w.world.throwIn.set("openPr", ["first", "second"]);
		await built();

		expect(w.dataOf(KEY).reason).toBe("Effect openPr crashed: first");
		await w.act(KEY, "prRetry");
		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).reason).toBe("Effect openPr crashed: second");
		expect(w.dataOf(KEY).effectError).toEqual({
			effect: "openPr",
			message: "second",
		});
		expect(parkComments()).toEqual([
			"Gaffer: Effect openPr crashed: first; the task is waiting for your decision",
			"Gaffer: Effect openPr crashed: second; the task is waiting for your decision",
		]);

		await w.act(KEY, "prRetry");
		expect(w.stageOf(KEY)).toBe("pr_open");
		expect(w.ghCreates()).toBe(1);
	});

	it("is on the card before the engine parks the task, and the stage lets a person out", async () => {
		await single();
		w.world.throwIn.set("openPr", ["gh is not installed"]);
		w.world.passesOff = true;
		await built();

		// Nothing parked it yet: it sits in pr_opening with the error.
		expect(w.stageOf(KEY)).toBe("pr_opening");
		expect(w.coreOf(KEY).effectName).toBeNull();
		expect((await rowOf())?.effectError).toEqual({
			effect: "openPr",
			message: "gh is not installed",
		});
		expect((await detailOf()).effectError?.effect).toBe("openPr");
		expect(await w.board.attention()).toMatchObject({ needsHuman: 1 });
		const stage = (await detailOf()).actions.map((action) => action.effect);

		expect(stage).toEqual(["prRetry", "toReview", "cancel"]);

		// A person retries from the stage itself.
		expect((await w.act(KEY, "prRetry")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("pr_open");
		expect(lastError()).toBeNull();

		// And when the engine comes back it finds nothing to park.
		w.world.passesOff = false;
		await w.settle();
		expect(w.stageOf(KEY)).toBe("pr_open");
		expect(parkComments()).toEqual([]);
	});

	it("the exit 'To review' hands the task to the review, 'Cancel' cancels it", async () => {
		await single();
		w.world.throwIn.set("openPr", ["down"]);
		w.world.passesOff = true;
		await built();

		expect((await w.act(KEY, "toReview")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("review");

		// It is the same failure that is still in lastError; the review stage is not its stage.
		w.world.passesOff = false;
		await w.settle();
		await w.time(MINUTE);
		expect(w.stageOf(KEY)).toBe("review");
		expect(parkComments()).toEqual([]);
		expect((await rowOf())?.effectError).toBeNull();

		await w.act(KEY, "approve");
		expect(w.stageOf(KEY)).toBe("pr_open");
	});

	it("cancel works from the failed stage", async () => {
		await single();
		w.world.throwIn.set("openPr", ["down"]);
		w.world.passesOff = true;
		await built();

		expect((await w.act(KEY, "cancel")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("canceled");
	});
});

describe("an exception in merge (delivery merge)", () => {
	const merging = { delivery: "merge", autoApprove: "off" };

	it("parks; back to the review and an approval merge it", async () => {
		await single({ settings: merging });
		await built();
		expect(w.stageOf(KEY)).toBe("review");
		w.world.throwIn.set("merge", ["cannot lock ref"]);

		await w.act(KEY, "approve");

		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).reason).toBe("Effect merge crashed: cannot lock ref");
		expect(w.mainHead()).not.toBe(w.dataOf(KEY).review?.reviewedSha);

		expect((await w.act(KEY, "toReview")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("review");
		expect((await w.act(KEY, "approve")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("done");
		expect(w.mainHead()).toBe(w.dataOf(KEY).review?.reviewedSha);
		expect(parkComments()).toHaveLength(1);
	});

	it("'Merge again' retries from the merging stage while it is not parked", async () => {
		await single({ settings: merging });
		await built();
		w.world.throwIn.set("merge", ["cannot lock ref"]);
		w.world.passesOff = true;
		await w.act(KEY, "approve");

		expect(w.stageOf(KEY)).toBe("merging");
		expect((await rowOf())?.effectError?.effect).toBe("merge");
		expect((await detailOf()).actions.map((action) => action.effect)).toEqual([
			"mergeRetry",
			"toReview",
			"cancel",
		]);

		expect((await w.act(KEY, "mergeRetry")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("done");
		expect(lastError()).toBeNull();
	});

	it("an approval that throws in the review stage: parked once, and going back to the review is not parked again", async () => {
		await single({ settings: merging });
		await built();
		w.world.throwIn.set("approve", ["head moved"]);

		await w.act(KEY, "approve");
		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).reason).toBe("Effect approve crashed: head moved");

		await w.act(KEY, "toReview");
		await w.time(MINUTE);
		await w.time(MINUTE);
		// lastError still names approve, an action of the review stage, but nothing was run since the entry.
		expect(lastError()?.effectName).toBe("approve");
		expect(w.stageOf(KEY)).toBe("review");
		expect(parkComments()).toHaveLength(1);

		await w.act(KEY, "approve");
		expect(w.stageOf(KEY)).toBe("done");
	});
});

describe("an exception in aiReview", () => {
	it("is visible, the card waits for a person, 'Repeat AI review' passes", async () => {
		await single();
		w.world.throwIn.set("aiReview", ["step name used twice"]);
		w.world.passesOff = true;
		await built();

		expect(w.stageOf(KEY)).toBe("ai_review");
		expect((await rowOf())?.effectError).toEqual({
			effect: "aiReview",
			message: "step name used twice",
		});
		expect((await detailOf()).actions.map((action) => action.effect)).toEqual([
			"aiRetry",
			"toReview",
			"stop",
			"backlog",
			"cancel",
		]);

		expect((await w.act(KEY, "aiRetry")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("pr_open");
		expect(w.dataOf(KEY).aiVerdict?.verdict).toBe("passed");
		expect(lastError()).toBeNull();
		expect(
			w.fake.spawned.filter((input) => input.title.startsWith("AI review")),
		).toHaveLength(1);
	});

	it("parked by the engine: the retry from needs_human passes", async () => {
		await single();
		w.world.throwIn.set("aiReview", ["boom"]);
		await built();

		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).reason).toBe("Effect aiReview crashed: boom");
		expect((await w.act(KEY, "aiRetry")).ok).toBe(true);
		expect(w.stageOf(KEY)).toBe("pr_open");
		expect(parkComments()).toHaveLength(1);
	});
});

describe("a task that is not to be touched", () => {
	it("in needs_human with an old lastError nothing is parked, commented or announced", async () => {
		await single();
		w.world.throwIn.set("gate", ["boom"]);
		await built();
		await w.time(MINUTE);
		const before = {
			counter: w.coreOf(KEY).counter,
			comments: w.commentsOf(KEY).length,
			pushed: w.pushed.length,
			reason: w.dataOf(KEY).reason,
		};

		for (let index = 0; index < 3; index += 1) {
			await w.settle();
			await w.time(MINUTE);
		}

		expect({
			counter: w.coreOf(KEY).counter,
			comments: w.commentsOf(KEY).length,
			pushed: w.pushed.length,
			reason: w.dataOf(KEY).reason,
		}).toEqual(before);
	});

	it("a building task with an old error of another effect is not parked", async () => {
		await single();
		w.coreOf(KEY).lastError = { message: "old", effectName: "gate" };

		await w.time(MINUTE);
		expect(w.stageOf(KEY)).toBe("building");
		expect(parkComments()).toEqual([]);
		expect((await rowOf())?.effectError).toBeNull();
	});

	it("a task whose effect runs again is not parked while it runs, whatever lastError still says", async () => {
		await single();
		w.world.throwIn.set("gate", ["boom"]);
		w.world.passesOff = true;
		await built();
		expect(w.stageOf(KEY)).toBe("approval");

		const seen: string[] = [];

		w.world.passesOff = false;
		w.world.beforeEffect = async () => {
			// The engine passes while the retried effect waits to run, with the old error in lastError.
			await w.pass();
			seen.push(`${w.stageOf(KEY)}:${w.coreOf(KEY).effectName}`);
		};
		await w.act(KEY, "gateRetry");

		expect(seen).toEqual([
			"approval:gateRetry",
			"approval:gate",
			"pr_opening:openPr",
		]);
		expect(w.stageOf(KEY)).toBe("pr_open");
		expect(parkComments()).toEqual([]);
	});
});

describe("a way out for each stage that starts an effect", () => {
	it("building: 'Hand to me' parks the task for a person with a reason and stops the agents", async () => {
		await single();
		expect(w.stageOf(KEY)).toBe("building");

		expect((await w.act(KEY, "toHuman")).ok).toBe(true);

		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).reason).toBe(
			"Handed to a person manually: agents stopped",
		);
		expect(w.calls.some((call) => call.startsWith("stop"))).toBe(true);
	});

	it("every such stage of the flow lists cancel", async () => {
		await single();
		const spec = w.v.engine.flow.stages;

		for (const [id, stage] of Object.entries(spec)) {
			if (stage.onEnter) {
				expect(stage.effects, id).toContain("cancel");
			}
		}
	});
});

describe("the budget stop does not outlive the stop", () => {
	const reviewerOverBudget = async () => {
		await single({ settings: { tokenBudget: 5000 } });
		w.world.review = () => {
			w.fake.tokenTotals.set(`thread-${w.fake.spawned.length}`, 4500);

			return { status: "idle", output: "SUMMARY: ok\nVERDICT: PASS" };
		};
		await built(KEY, 1000);
	};

	it("budget stop -> 'To your review' -> PR merged: not stopped by the budget, continue refused", async () => {
		await reviewerOverBudget();
		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).budgetStage).toBe("ai_review");
		expect((await detailOf()).tokenUsage?.stoppedByBudget).toBe(true);

		await w.act(KEY, "toReview");
		expect(w.stageOf(KEY)).toBe("review");
		expect(w.dataOf(KEY).budgetStage ?? null).toBeNull();

		await w.act(KEY, "approve");
		expect(w.stageOf(KEY)).toBe("pr_open");
		w.mergePr(KEY);
		await w.act(KEY, "checkPr");
		expect(w.stageOf(KEY)).toBe("done");

		expect((await detailOf()).tokenUsage?.stoppedByBudget).toBe(false);
		await expect(
			w.board.continueBudget({ key: KEY, limit: 90000 }),
		).rejects.toThrow("was not stopped by its token budget");
		expect(w.stageOf(KEY)).toBe("done");
	});

	it("budget stop -> PR closed by hand -> markMerged: the mark is gone", async () => {
		await reviewerOverBudget();

		await w.act(KEY, "markMerged");
		expect(w.stageOf(KEY)).toBe("done");
		expect((await detailOf()).tokenUsage?.stoppedByBudget).toBe(false);
	});

	it("a parked effect failure after a budget stop drops the budget mark", async () => {
		await reviewerOverBudget();
		await w.act(KEY, "toReview");
		w.world.throwIn.set("openPr", ["down"]);
		await w.act(KEY, "approve");

		expect(w.stageOf(KEY)).toBe("needs_human");
		expect(w.dataOf(KEY).budgetStage ?? null).toBeNull();
		expect((await detailOf()).tokenUsage?.stoppedByBudget).toBe(false);
		await expect(
			w.board.continueBudget({ key: KEY, limit: 90000 }),
		).rejects.toThrow("was not stopped by its token budget");
	});
});
