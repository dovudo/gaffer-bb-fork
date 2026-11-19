import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { mirrored, targetStage } from "./stage.js";
import { HermesStage } from "./stages.js";
import { Bucket, FollowUpState, type HermesItem } from "./types.js";

const base = (): HermesItem => {
	const item = recordedReview().items[0];

	if (!item) {
		throw new Error("fixture has no item");
	}

	return item;
};

const withFollowUp = (state: FollowUpState): HermesItem => {
	const item = base();

	return { ...item, followUp: { ...item.followUp, state } };
};

describe("where a mirrored task belongs", () => {
	it("follows the card's follow-up", () => {
		expect(targetStage(base())).toBe(HermesStage.Owner);
		expect(targetStage(withFollowUp(FollowUpState.Working))).toBe(
			HermesStage.Hermes,
		);
		expect(targetStage(withFollowUp(FollowUpState.Asks))).toBe(
			HermesStage.Owner,
		);
		expect(targetStage(withFollowUp(FollowUpState.Replied))).toBe(
			HermesStage.Check,
		);
		expect(targetStage(withFollowUp(FollowUpState.Failed))).toBe(
			HermesStage.Owner,
		);
		expect(targetStage({ ...base(), bucket: Bucket.HermesWorking })).toBe(
			HermesStage.Hermes,
		);
	});

	it("closes, dismisses and puts off as Hermes did", () => {
		expect(targetStage({ ...base(), resolved: true })).toBe(HermesStage.Done);
		expect(targetStage({ ...base(), bucket: Bucket.Closed })).toBe(
			HermesStage.Done,
		);
		expect(targetStage({ ...base(), dismissed: true, resolved: true })).toBe(
			HermesStage.Dismissed,
		);
		expect(targetStage({ ...base(), bucket: Bucket.Snoozed })).toBe(
			HermesStage.Later,
		);
	});

	it("mirrors only cards waiting for the owner or with Hermes at work", () => {
		expect(recordedReview().items.map(mirrored)).toEqual([true, true, false]);
	});
});
