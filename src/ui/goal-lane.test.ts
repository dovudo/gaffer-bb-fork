import { describe, expect, it } from "vitest";
import { boardRow } from "../../test/fixtures/board-row.js";
import { proposedFlows } from "../../test/fixtures/proposed-flows.js";
import { layoutOf } from "../board/layout.js";
import { GoalPhase, MergeMethod } from "../board/ui.js";
import { groupByLane } from "./lanes.js";

const spec = proposedFlows()["claude-sol.v10"];

const goal = (phase: GoalPhase) => ({
	...boardRow("TP-19", "epic", 1),
	goalBranch: {
		branch: "gaffer/tra-641-mail",
		ownerSet: false,
		phase,
		note: null,
		publishes: true,
		base: "main",
		mergeMethod: MergeMethod.Merge,
	},
});

const laneOf = (row: ReturnType<typeof boardRow>) => {
	if (!spec) {
		throw new Error("no flow v10");
	}

	return groupByLane(layoutOf(spec), [row]).find(
		(group) => group.rows.length > 0,
	)?.id;
};

describe("the lane of a goal with a branch (ADR 0075)", () => {
	it.each([
		[GoalPhase.Building, "goals"],
		[GoalPhase.Review, "pr"],
		[GoalPhase.Closed, "needsYou"],
		[GoalPhase.Blocked, "needsYou"],
		[GoalPhase.Merged, "goals"],
	])("%s → %s", (phase, lane) => {
		expect(laneOf(goal(phase))).toBe(lane);
	});

	it("a goal without a branch stays in its stage's lane", () => {
		const { goalBranch: _branch, ...plain } = goal(GoalPhase.Review);

		expect(laneOf(plain)).toBe("goals");
	});

	it("a goal in PR / merge with a pending proposal is in Needs you", () => {
		expect(
			laneOf({
				...goal(GoalPhase.Review),
				proposal: { id: "p", summary: "s" },
			}),
		).toBe("needsYou");
	});
});
