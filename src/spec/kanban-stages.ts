import { EffectName as E, StageName as S } from "../flow/index.js";
import type { FlowSpec } from "./types.js";

const working = [E.Stop, E.Backlog, E.Cancel];

// Today's stage rules, in StageName declaration order.
export const kanbanStages: FlowSpec["stages"] = {
	[S.Backlog]: { actions: [E.Plan, E.Start, E.Cancel] },
	[S.Todo]: { actions: [E.Start, E.Backlog, E.Cancel] },
	[S.Claiming]: { onEnter: E.Claim, actions: [...working] },
	[S.Building]: { onEnter: E.Build, actions: [E.Built, ...working] },
	[S.Verifying]: { onEnter: E.Verify, actions: [...working] },
	[S.Review]: { actions: [E.Approve, E.Rework, E.Rebuild, ...working] },
	[S.Merging]: { onEnter: E.Merge, actions: [] },
	[S.Done]: { actions: [E.Revert, E.Reopen] },
	[S.NeedsHuman]: {
		actions: [
			E.Retry,
			E.Rebuild,
			E.Adopt,
			E.MarkMerged,
			E.Investigate,
			E.Cancel,
		],
	},
	[S.Canceled]: { actions: [E.Reopen] },
};
