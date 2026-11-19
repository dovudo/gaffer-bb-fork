import { targetStage } from "./stage.js";
import { HermesStage } from "./stages.js";
import type { FollowUp, HermesItem } from "./types.js";

const CLOSED: readonly string[] = [HermesStage.Done, HermesStage.Dismissed];

const newFollowUp = (before: FollowUp, after: FollowUp) =>
	before.state !== after.state ||
	before.sentAt !== after.sentAt ||
	before.finishedAt !== after.finishedAt;

// A task closed in Gaffer (done or not needed) stays closed while Hermes still lists its card as open, unless
// Hermes reports a new follow-up since the card Gaffer kept (ADR 0071): the sync does not undo the owner's close.
export const holdsClosed = (
	stage: string | null,
	kept: HermesItem | null,
	item: HermesItem,
) =>
	stage !== null &&
	CLOSED.includes(stage) &&
	!CLOSED.includes(targetStage(item)) &&
	kept !== null &&
	!newFollowUp(kept.followUp, item.followUp);
