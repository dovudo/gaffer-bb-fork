import { describe, expect, it } from "vitest";
import { proposedFlows } from "../../test/fixtures/proposed-flows.js";
import { KANBAN_SPEC } from "./kanban.js";
import { reviewActionsOf } from "./review-actions.js";
import type { FlowSpec } from "./types.js";

const flows = proposedFlows();
const flow = (name: string): FlowSpec => flows[name] ?? KANBAN_SPEC;

describe("reviewActionsOf", () => {
	it("reads the kanban review: approve accepts, rework sends back", () => {
		expect(reviewActionsOf(KANBAN_SPEC, "review")).toEqual({
			accept: "approve",
			back: "rework",
			plan: false,
		});
	});

	it("reads ops check: a plain move to done accepts", () => {
		expect(reviewActionsOf(flow("ops.v6"), "check")).toEqual({
			accept: "accept",
			back: "rework",
			plan: false,
		});
	});

	it("reads a plan review: the first plan approval accepts, the rewrite sends back", () => {
		expect(reviewActionsOf(flow("claude-sol.v10"), "plan_review")).toEqual({
			accept: "approvePlanStart",
			back: "rewritePlan",
			plan: true,
		});
	});

	it("leaves needs_human, a pull request, a machine stage and a Hermes check alone", () => {
		const sol = flow("claude-sol.v10");

		expect(reviewActionsOf(sol, "needs_human")).toBeUndefined();
		expect(reviewActionsOf(sol, "pr_open")).toBeUndefined();
		expect(reviewActionsOf(sol, "building")).toBeUndefined();
		expect(reviewActionsOf(flow("hermes.v1"), "checking")).toBeUndefined();
	});

	it("needs both answers: a stage that only accepts stays a person's stage", () => {
		const spec = {
			...KANBAN_SPEC,
			stages: {
				...KANBAN_SPEC.stages,
				review: { actions: ["approve", "cancel"] },
			},
		};

		expect(reviewActionsOf(spec, "review")).toBeUndefined();
	});

	it("needs a person: a stage marked attention false is not a review", () => {
		const spec = {
			...KANBAN_SPEC,
			stages: {
				...KANBAN_SPEC.stages,
				review: {
					...(KANBAN_SPEC.stages.review ?? { actions: [] }),
					attention: false,
				},
			},
		};

		expect(reviewActionsOf(spec, "review")).toBeUndefined();
	});
});
