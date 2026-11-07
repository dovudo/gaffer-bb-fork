import { StageName } from "../../../src/flow/index.js";
import { DragRule } from "../../../src/spec/index.js";

// Today's board columns (src/ui/columns.ts before ADR 0022): order, title, icon, drag rule, drop target.
export const FROZEN_COLUMNS = [
	[StageName.Backlog, "Backlog", "circle-dashed", DragRule.Free, true],
	[StageName.Todo, "Todo", "circle", DragRule.Free, true],
	[StageName.Claiming, "Claiming", "package", DragRule.Stop, false],
	[StageName.Building, "Building", "hammer", DragRule.Stop, false],
	[StageName.Verifying, "Verifying", "flask-conical", DragRule.Stop, false],
	[StageName.Review, "Human review", "eye", DragRule.Stop, false],
	[StageName.Merging, "Merging", "git-merge", DragRule.Locked, false],
	[StageName.NeedsHuman, "Needs human", "alert-triangle", DragRule.Free, false],
	[StageName.Done, "Done", "check-circle", DragRule.Free, false],
	[StageName.Canceled, "Canceled", "x-circle", DragRule.Free, true],
] as const;

export const frozenColumns = () =>
	FROZEN_COLUMNS.map(([stage, title, icon, drag, drop]) => ({
		stage,
		title,
		icon,
		drag,
		drop,
	}));
