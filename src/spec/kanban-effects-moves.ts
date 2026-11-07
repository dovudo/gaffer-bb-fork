import { KANBAN } from "../blocks/index.js";
import { EffectName, Tone } from "../flow/index.js";
import type { FlowSpec } from "./types.js";

// Today's moves, in KANBAN's key order; block params are the KANBAN refs (ADR 0015).
export const kanbanMoveEffects: FlowSpec["effects"] = {
	[EffectName.Plan]: { ...KANBAN[EffectName.Plan], label: "Plan" },
	[EffectName.Start]: {
		...KANBAN[EffectName.Start],
		label: "Start",
		tone: Tone.Primary,
	},
	[EffectName.Reopen]: { ...KANBAN[EffectName.Reopen], label: "Reopen" },
	[EffectName.Built]: {
		...KANBAN[EffectName.Built],
		label: "Agent done → verify",
	},
	[EffectName.Adopt]: { ...KANBAN[EffectName.Adopt], label: "Adopt branch" },
	[EffectName.Stop]: { ...KANBAN[EffectName.Stop], label: "Stop" },
	[EffectName.Backlog]: {
		...KANBAN[EffectName.Backlog],
		label: "Back to backlog",
	},
	[EffectName.Cancel]: {
		...KANBAN[EffectName.Cancel],
		label: "Cancel",
		tone: Tone.Destructive,
	},
	[EffectName.MarkMerged]: {
		...KANBAN[EffectName.MarkMerged],
		label: "Mark merged",
	},
};
