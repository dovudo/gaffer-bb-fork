import { describe, expect, it } from "vitest";
import { Priority } from "../contract/index.js";
import { briefInput } from "../intake/fixtures.js";
import type { Brief } from "../intake/types.js";
import { reviewOf } from "./brief-review.js";

const brief = (over: Partial<Brief> = {}): Brief =>
	({
		...briefInput(),
		proposedCriteria: [],
		risks: [],
		...over,
	}) as unknown as Brief;

describe("reviewOf", () => {
	it("puts the goal and the criteria first, with how each is checked kept apart from its text", () => {
		const review = reviewOf(brief());

		expect(review.goal).toBe(briefInput().contract.goal);
		expect(review.criteria[0]).toMatchObject({ id: "c1", want: false });
		expect(review.criteria[0]?.how).not.toBe("");
		expect(review.criteria[0]?.text).not.toContain(review.criteria[0]?.how);
	});

	it("counts musts and wants and marks the criteria the interviewer added", () => {
		const base = brief();
		const criteria = base.contract.criteria.map((item, at) =>
			at === 0 ? { ...item, priority: Priority.Want } : item,
		);
		const review = reviewOf({
			...base,
			contract: { ...base.contract, criteria },
			proposedCriteria: ["c2"],
		});

		expect(review.addedCount).toBe(1);
		expect(review.wants).toBe(1);
		expect(review.musts).toBe(criteria.length - 1);
		expect(review.criteria.find((item) => item.id === "c2")?.added).toBe(true);
		expect(review.criteria.find((item) => item.id === "c1")?.added).toBe(false);
	});

	it("folds the context, assumptions, risks and runbook away and drops the empty ones", () => {
		const base = brief();
		const review = reviewOf({
			...base,
			contract: { ...base.contract, assumptions: [], runbook: null },
			risks: [],
		});

		expect(review.more.map((item) => item.label)).toEqual(["Context"]);
	});

	it("lists the risks with what handles each", () => {
		const base = brief();
		const review = reviewOf({
			...base,
			risks: [{ risk: "Fix fits the corpus only", handledBy: "c4" }],
		} as Brief);

		expect(
			review.more.find((item) => item.label.startsWith("Risks"))?.lines,
		).toEqual(["Fix fits the corpus only (handled by c4)"]);
	});
});
