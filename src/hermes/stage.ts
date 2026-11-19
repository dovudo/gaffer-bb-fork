import { HermesStage } from "./stages.js";
import { Bucket, FollowUpState, type HermesItem } from "./types.js";

// The cards Gaffer mirrors: those waiting for the owner and those Hermes works on.
export const mirrored = (item: HermesItem) =>
	item.bucket === Bucket.WaitingForMe || item.bucket === Bucket.HermesWorking;

// Where the mirrored task belongs by what Hermes says now (Hermes is the truth, ADR 0071).
export const targetStage = (item: HermesItem): HermesStage => {
	if (item.dismissed) {
		return HermesStage.Dismissed;
	}

	if (item.resolved || item.bucket === Bucket.Closed) {
		return HermesStage.Done;
	}

	if (item.bucket === Bucket.Snoozed) {
		return HermesStage.Later;
	}

	if (
		item.bucket === Bucket.HermesWorking ||
		item.followUp.state === FollowUpState.Working
	) {
		return HermesStage.Hermes;
	}

	return item.followUp.state === FollowUpState.Replied
		? HermesStage.Check
		: HermesStage.Owner;
};
