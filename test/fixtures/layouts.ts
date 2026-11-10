import {
	type BoardLayout,
	ColumnRole,
	DragRule,
	type LayoutColumn,
} from "../../src/board/ui.js";

// Hand-built layouts for the src/ui rule tests.
const ROLES: Readonly<Record<string, ColumnRole>> = {
	backlog: ColumnRole.Backlog,
	todo: ColumnRole.Queue,
	needs_human: ColumnRole.Attention,
	done: ColumnRole.TerminalDone,
	canceled: ColumnRole.TerminalCanceled,
};

export const column = (
	stage: string,
	title: string,
	drag = DragRule.Free,
	drop = false,
): LayoutColumn => ({
	stage,
	title,
	icon: "",
	drag,
	drop,
	role: ROLES[stage] ?? ColumnRole.Machine,
});

// Kanban's shape in brief: drop columns, a stop column, the locked merging column, done and needs_human.
export const SMALL: BoardLayout = {
	columns: [
		column("backlog", "Backlog", DragRule.Free, true),
		column("todo", "Todo", DragRule.Free, true),
		column("building", "Building", DragRule.Stop),
		column("merging", "Merging", DragRule.Locked),
		column("needs_human", "Needs human"),
		column("done", "Done"),
		column("canceled", "Canceled", DragRule.Free, true),
	],
	fallback: [],
};

// SMALL plus a free custom stage and a locked custom stage.
export const CUSTOM: BoardLayout = {
	columns: [
		...SMALL.columns,
		column("security", "Security"),
		column("deploy", "Deploy", DragRule.Locked),
	],
	fallback: [],
};

// Only Backlog and a custom Security take drops.
export const NARROW: BoardLayout = {
	columns: [
		column("backlog", "Backlog", DragRule.Free, true),
		column("building", "Building", DragRule.Stop),
		column("security", "Security", DragRule.Free, true),
	],
	fallback: [],
};

export const toSecurity = [{ target: "security" }];

// A dragged row with these action targets and hidden effects.
export const row = (
	actions: readonly { target?: string }[],
	hiddenEffects: readonly string[] = [],
) => ({ actions, hiddenEffects, missingStages: [] });
