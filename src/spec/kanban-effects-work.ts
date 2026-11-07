import { KANBAN } from "../blocks/index.js";
import { EffectName, Tone } from "../flow/index.js";
import type { FlowSpec } from "./types.js";

// Today's work effects, in KANBAN's key order.
export const kanbanWorkEffects: FlowSpec["effects"] = {
	[EffectName.Claim]: { ...KANBAN[EffectName.Claim], label: "Claim" },
	[EffectName.Build]: { ...KANBAN[EffectName.Build], label: "Build" },
	[EffectName.Verify]: { ...KANBAN[EffectName.Verify], label: "Verify" },
	[EffectName.Approve]: {
		...KANBAN[EffectName.Approve],
		label: "Approve & merge",
		tone: Tone.Primary,
	},
	[EffectName.Merge]: { ...KANBAN[EffectName.Merge], label: "Merge" },
	[EffectName.Rework]: {
		...KANBAN[EffectName.Rework],
		label: "Request changes",
	},
	[EffectName.Rebuild]: {
		...KANBAN[EffectName.Rebuild],
		label: "Rebuild with context",
	},
	[EffectName.Retry]: {
		...KANBAN[EffectName.Retry],
		label: "Try from scratch",
		tone: Tone.Primary,
	},
	[EffectName.Investigate]: {
		...KANBAN[EffectName.Investigate],
		label: "Investigate",
	},
	[EffectName.Revert]: {
		...KANBAN[EffectName.Revert],
		label: "Revert",
		tone: Tone.Destructive,
	},
};
