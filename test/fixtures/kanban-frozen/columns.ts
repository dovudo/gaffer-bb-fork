import { StageName } from "../../../src/flow/index.js";
import { ColumnRole, DragRule } from "../../../src/spec/index.js";

// Today's board columns (src/ui/columns.ts before ADR 0022): order, title, icon, drag rule, drop target, and
// the role ADR 0060 gives the stage (review: ADR 0082).
export const FROZEN_COLUMNS = [
	[
		StageName.Backlog,
		"Backlog",
		"circle-dashed",
		DragRule.Free,
		true,
		ColumnRole.Backlog,
	],
	[StageName.Todo, "Todo", "circle", DragRule.Free, true, ColumnRole.Queue],
	[
		StageName.Claiming,
		"Claiming",
		"package",
		DragRule.Stop,
		false,
		ColumnRole.Machine,
	],
	[
		StageName.Building,
		"Building",
		"hammer",
		DragRule.Stop,
		false,
		ColumnRole.Machine,
	],
	[
		StageName.Verifying,
		"Verifying",
		"flask-conical",
		DragRule.Stop,
		false,
		ColumnRole.Checking,
	],
	[
		StageName.Review,
		"Human review",
		"eye",
		DragRule.Stop,
		false,
		ColumnRole.Review,
	],
	[
		StageName.Merging,
		"Merging",
		"git-merge",
		DragRule.Locked,
		false,
		ColumnRole.Pr,
	],
	[
		StageName.NeedsHuman,
		"Needs human",
		"alert-triangle",
		DragRule.Free,
		false,
		ColumnRole.Attention,
	],
	[
		StageName.Done,
		"Done",
		"check-circle",
		DragRule.Free,
		false,
		ColumnRole.TerminalDone,
	],
	[
		StageName.Canceled,
		"Canceled",
		"x-circle",
		DragRule.Free,
		true,
		ColumnRole.TerminalCanceled,
	],
] as const;

export const frozenColumns = () =>
	FROZEN_COLUMNS.map(([stage, title, icon, drag, drop, role]) => ({
		stage,
		title,
		icon,
		drag,
		drop,
		role,
	}));
