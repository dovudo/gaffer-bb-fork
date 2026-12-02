import { describe, expect, it } from "vitest";
import { FocusSection, focusSectionOf } from "./focus-section.js";
import { FocusTag, focusTagOf } from "./focus-tag.js";
import { LaneId } from "./lane-table.js";

const proposal = { id: "p1", summary: "Взять в работу? Да." };
const review = { accept: "approve", back: "rework", plan: false, marks: null };

describe("focusSectionOf", () => {
	it("puts a pending triage proposal under «Что начинать», in any stage", () => {
		expect(focusSectionOf({ attention: false, proposal }, LaneId.Backlog)).toBe(
			FocusSection.Start,
		);
		expect(focusSectionOf({ attention: true, proposal }, LaneId.NeedsYou)).toBe(
			FocusSection.Start,
		);
	});

	it("puts a stop, a failed effect, a Review result and an open question under decisions", () => {
		const lane = LaneId.Working;

		expect(focusSectionOf({ attention: true }, LaneId.NeedsYou)).toBe(
			FocusSection.Decide,
		);
		expect(
			focusSectionOf({ attention: false, effectError: { effect: "x" } }, lane),
		).toBe(FocusSection.Decide);
		expect(focusSectionOf({ attention: true, review }, LaneId.Review)).toBe(
			FocusSection.Decide,
		);
		expect(focusSectionOf({ attention: false, openQuestions: 1 }, lane)).toBe(
			FocusSection.Decide,
		);
	});

	it("puts a task in Planning, Working or Checking under «Идёт сейчас»", () => {
		for (const lane of [LaneId.Planning, LaneId.Working, LaneId.Checking]) {
			expect(focusSectionOf({ attention: false }, lane)).toBe(
				FocusSection.Running,
			);
		}
	});

	it("leaves out the backlog, the queue, delivery, closed tasks and an unknown lane", () => {
		for (const lane of [LaneId.Backlog, LaneId.Start, LaneId.Pr, undefined]) {
			expect(focusSectionOf({ attention: false }, lane)).toBe(null);
		}

		expect(focusSectionOf({ attention: false, proposal }, LaneId.Done)).toBe(
			null,
		);
		expect(
			focusSectionOf({ attention: false, openQuestions: 2 }, LaneId.Canceled),
		).toBe(null);
	});
});

describe("focusTagOf", () => {
	it("names what the owner settles", () => {
		expect(focusTagOf({ attention: true, effectError: { effect: "x" } })).toBe(
			FocusTag.Error,
		);
		expect(focusTagOf({ attention: true, hermes: { line: "?" } })).toBe(
			FocusTag.Hermes,
		);
		expect(focusTagOf({ attention: true, review })).toBe(FocusTag.Review);
		expect(focusTagOf({ attention: false, openQuestions: 1 })).toBe(
			FocusTag.Question,
		);
		expect(focusTagOf({ attention: true })).toBe(FocusTag.Stop);
	});
});
