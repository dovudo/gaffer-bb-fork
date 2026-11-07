import { StageName } from "../flow/index.js";
import { DragRule } from "./drag.js";
import type { FlowSpec } from "./types.js";

// Board order, which differs from stage order: needs_human comes before done.
export const kanbanColumns: FlowSpec["columns"] = [
	{
		stage: StageName.Backlog,
		title: "Backlog",
		icon: "circle-dashed",
		drop: true,
	},
	{ stage: StageName.Todo, title: "Todo", icon: "circle", drop: true },
	{
		stage: StageName.Claiming,
		title: "Claiming",
		icon: "package",
		drag: DragRule.Stop,
	},
	{
		stage: StageName.Building,
		title: "Building",
		icon: "hammer",
		drag: DragRule.Stop,
	},
	{
		stage: StageName.Verifying,
		title: "Verifying",
		icon: "flask-conical",
		drag: DragRule.Stop,
	},
	{
		stage: StageName.Review,
		title: "Human review",
		icon: "eye",
		drag: DragRule.Stop,
	},
	{
		stage: StageName.Merging,
		title: "Merging",
		icon: "git-merge",
		drag: DragRule.Locked,
	},
	{ stage: StageName.NeedsHuman, title: "Needs human", icon: "alert-triangle" },
	{ stage: StageName.Done, title: "Done", icon: "check-circle" },
	{
		stage: StageName.Canceled,
		title: "Canceled",
		icon: "x-circle",
		drop: true,
	},
];
