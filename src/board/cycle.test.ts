import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { type Contract, CriterionStatus } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import { type FlowSpec, KANBAN_SPEC, parseFlowSpec } from "../spec/index.js";
import { buildCycle } from "./cycle.js";
import { cycleView } from "./schema-cycle.js";

const OPS = (): FlowSpec => {
	const parsed = parseFlowSpec(
		JSON.parse(
			readFileSync(
				new URL("../../flows-proposed/ops.v4.flow.json", import.meta.url),
				"utf8",
			),
		),
	);

	if (!("spec" in parsed)) {
		throw new Error(parsed.issues.join("; "));
	}

	return parsed.spec;
};

// The contract with its first `passed` criteria passed.
const passing = (passed: number): Contract => {
	const value = contractOf();

	return {
		...value,
		criteria: value.criteria.map((item, index) =>
			index < passed
				? { ...item, status: CriterionStatus.Passed, evidence: "seen" }
				: item,
		),
	};
};

const data = (extra: Partial<BoardData>): BoardData => ({
	taskId: "t1",
	...extra,
});

const MID = { evalRound: 1, evalProgress: [1], evalNext: "Do c2 next" };

describe("buildCycle", () => {
	it("is none for a task without a contract", () => {
		expect(
			buildCycle({
				data: data(MID),
				stageId: "working",
				spec: OPS(),
				contract: undefined,
			}),
		).toBeNull();
	});

	it("is none for a flow without an evaluate stage", () => {
		expect(
			buildCycle({
				data: data(MID),
				stageId: "building",
				spec: KANBAN_SPEC,
				contract: passing(1),
			}),
		).toBeNull();
	});

	it("is none for a task that never ran the loop", () => {
		expect(
			buildCycle({
				data: data({}),
				stageId: "working",
				spec: OPS(),
				contract: passing(0),
			}),
		).toBeNull();
	});

	it("shows the round in progress, the progress and the history mid-loop", () => {
		const cycle = buildCycle({
			data: data(MID),
			stageId: "working",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle).toEqual({
			round: 2,
			maxRounds: 6,
			progress: { passed: 1, total: 2 },
			history: [1],
			stalled: 0,
			majorDrift: 0,
			nextHint: "Do c2 next",
			waiting: false,
			waitUntil: null,
			waitFor: null,
			stopReason: null,
		});
		expect(cycleView.parse(cycle)).toEqual(cycle);
	});

	it("cuts the hint to 400 characters", () => {
		const cycle = buildCycle({
			data: data({ ...MID, evalNext: `c2 ${"x".repeat(900)}` }),
			stageId: "working",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle?.nextHint).toHaveLength(400);
		expect(cycle?.nextHint?.endsWith("…")).toBe(true);
	});

	it("carries the stall and the drift counters", () => {
		const cycle = buildCycle({
			data: data({ ...MID, evalStalled: 1, evalMajorDrift: 1 }),
			stageId: "working",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle).toMatchObject({ stalled: 1, majorDrift: 1 });
	});

	it("shows the wake time while the task is in the waiting stage, and not the hint", () => {
		const cycle = buildCycle({
			data: data({
				...MID,
				waitUntil: "2026-11-11T09:00:00+00:00",
				waitFor: "the 09:00 report",
				evalNext: "The wait is over: check the 09:00 report.",
			}),
			stageId: "waiting",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle).toMatchObject({
			round: 1,
			waiting: true,
			waitUntil: "2026-11-11T09:00:00+00:00",
			waitFor: "the 09:00 report",
			nextHint: null,
		});
	});

	it("ignores a stale wake time once the task left the waiting stage", () => {
		const cycle = buildCycle({
			data: data({ ...MID, waitUntil: "2026-11-11T09:00:00+00:00" }),
			stageId: "working",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle).toMatchObject({ waiting: false, waitUntil: null });
	});

	it("gives the stop reason and the last judged round when the limit stopped the task", () => {
		const reason = "Evaluator: rounds exhausted (6 of 6). Not passed: c2";
		const cycle = buildCycle({
			data: data({
				evalRound: 6,
				evalProgress: [0, 1, 1, 1, 1, 1],
				reason,
			}),
			stageId: "needs_human",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle).toMatchObject({ round: 6, stopReason: reason });
	});

	it("gives no stop reason for a stop the loop did not cause", () => {
		const cycle = buildCycle({
			data: data({ ...MID, reason: "build: could not spawn the agent: x" }),
			stageId: "needs_human",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle).toMatchObject({ round: 1, stopReason: null });
	});

	it("reads the round limit from the evaluate params, and falls back when they are unreadable", () => {
		const spec = OPS();
		const entry = spec.effects.evaluate;

		if (!entry) {
			throw new Error("ops.v4 has no evaluate effect");
		}

		const limited = {
			...spec,
			effects: {
				...spec.effects,
				evaluate: { ...entry, params: { ...entry.params, maxRounds: 3 } },
			},
		};
		const broken = {
			...spec,
			effects: {
				...spec.effects,
				evaluate: { ...entry, params: { done: 1 } },
			},
		};
		const input = { data: data(MID), stageId: "working", contract: passing(1) };

		expect(buildCycle({ ...input, spec: limited })?.maxRounds).toBe(3);
		expect(buildCycle({ ...input, spec: broken })?.maxRounds).toBe(6);
	});

	it("never shows a round beyond the limit", () => {
		const cycle = buildCycle({
			data: data({ evalRound: 6, evalProgress: [1] }),
			stageId: "working",
			spec: OPS(),
			contract: passing(1),
		});

		expect(cycle?.round).toBe(6);
	});
});
