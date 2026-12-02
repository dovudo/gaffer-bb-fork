import { describe, expect, it } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import { LiveStatus } from "../store/index.js";
import { raisedLimit } from "../usage/index.js";
import { noopPorts } from "./noop-ports.js";
import { raiseBudgetEffect } from "./raise-budget.js";

// OC-7: stopped at 11 200 410 of a project budget of 8 000 000.
const USED = 11_200_410;
const ports = () =>
	fakePorts({
		settings: () => ({ ...fakeSettings, tokenBudget: 8_000_000 }),
		store: {
			...noopPorts.store,
			listTaskThreads: () => [
				{
					taskId: "t1",
					threadId: "thr_demo_builder",
					presetName: "claude-builder",
					title: "OC-7",
					liveStatus: LiveStatus.Idle,
					attachedAt: "2026-11-17T17:31:01.088Z",
					tokens: USED,
				},
			],
		},
	});
const stopped = {
	taskId: "t1",
	reason: `Token budget exceeded: ${USED} of 8000000`,
	budgetStage: StageName.Building,
	attempts: 2,
};
const raise = (used: ReturnType<typeof ports>) =>
	raiseBudgetEffect(used, { stage: StageName.Building });

describe("raiseBudget", () => {
	it("raises the task's own limit half again above its use, says the number and rebuilds", async () => {
		const used = ports();
		const result = await raise(used).run(fakeContext(stopped));
		const next = result.data?.(stopped);

		expect(result.goto).toBe(StageName.Building);
		expect(next).toMatchObject({
			tokenLimit: 16_800_615,
			attempts: 0,
			reason: `rebuild with context: Token budget exceeded: ${USED} of 8000000`,
		});
		expect(next).not.toHaveProperty("budgetStage");
		expect(used.comment).toHaveBeenCalledWith(
			"t1",
			`Gaffer: raised this task's token budget to 16800615 tokens (it used ${USED} of 8000000); rebuilding`,
		);
	});

	it("says the same number once when the effect replays", async () => {
		const used = ports();
		const context = fakeContext(stopped);

		await raise(used).run(context);
		await raise(used).run(context.rerun());

		expect(used.comment).toHaveBeenCalledTimes(1);
	});

	it("leaves a task the budget did not stop where it is", async () => {
		const used = ports();
		const result = await raise(used).run(
			fakeContext({ taskId: "t1", reason: "verify failed: x" }),
		);

		expect(result).toEqual({});
		expect(used.comment).toHaveBeenCalledWith(
			"t1",
			"Gaffer: the token budget did not stop this task; its budget stays as it is",
		);
	});
});

describe("raisedLimit", () => {
	it("is half again above the use or the limit, whichever is more", () => {
		expect(raisedLimit(USED, 8_000_000)).toBe(16_800_615);
		expect(raisedLimit(100, 1_000)).toBe(1_500);
		expect(raisedLimit(101, null)).toBe(152);
	});
});
