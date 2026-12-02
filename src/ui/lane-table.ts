import { ColumnRole } from "../spec/column-role.js";

// The lanes of the board and the list, in flow order (ADR 0060); SHOWN_LANE_ORDER puts Needs you first. A lane's title does not depend on the flow.
export enum LaneId {
	Backlog = "backlog",
	Start = "start",
	Planning = "planning",
	Working = "working",
	Checking = "checking",
	Pr = "pr",
	Waiting = "waiting",
	NeedsYou = "needsYou",
	Goals = "goals",
	// The result is ready: the owner accepts it or sends it back (ADR 0082).
	Review = "review",
	Done = "done",
	Canceled = "canceled",
}

// Each lane's title, icon (a name iconColumn knows draws a glyph, any other a muted ring) and the roles it holds.
export const LANES: readonly {
	id: LaneId;
	title: string;
	icon: string;
	role: ColumnRole;
}[] = [
	{
		id: LaneId.Backlog,
		title: "Backlog",
		icon: "circle-dashed",
		role: ColumnRole.Backlog,
	},
	{
		id: LaneId.Start,
		title: "To start",
		icon: "circle",
		role: ColumnRole.Queue,
	},
	{
		id: LaneId.Planning,
		title: "Planning",
		icon: "list-tree",
		role: ColumnRole.Planning,
	},
	{
		id: LaneId.Working,
		title: "Working",
		icon: "hammer",
		role: ColumnRole.Machine,
	},
	{
		id: LaneId.Checking,
		title: "Checking",
		icon: "flask-conical",
		role: ColumnRole.Checking,
	},
	{
		id: LaneId.Waiting,
		title: "Waiting",
		icon: "clock",
		role: ColumnRole.Waiting,
	},
	{
		id: LaneId.NeedsYou,
		title: "Needs you",
		icon: "alert-triangle",
		role: ColumnRole.Attention,
	},
	{ id: LaneId.Goals, title: "Goals", icon: "target", role: ColumnRole.Goal },
	{
		id: LaneId.Review,
		title: "Review",
		icon: "eye",
		role: ColumnRole.Review,
	},
	{
		id: LaneId.Pr,
		title: "PR / merge",
		icon: "git-pull-request",
		role: ColumnRole.Pr,
	},
	{
		id: LaneId.Done,
		title: "Done",
		icon: "check-circle",
		role: ColumnRole.TerminalDone,
	},
	{
		id: LaneId.Canceled,
		title: "Canceled",
		icon: "x-circle",
		role: ColumnRole.TerminalCanceled,
	},
];

// Lanes that are not drawn while they hold no card.
export const HIDDEN_WHEN_EMPTY: ReadonlySet<LaneId> = new Set([
	LaneId.Planning,
	LaneId.Waiting,
	LaneId.Goals,
]);

// Lanes gaffer alone moves cards into and between: a drop on one is refused, and an empty one starts
// collapsed.
export const DRIVEN_BY_GAFFER: ReadonlySet<LaneId> = new Set([
	LaneId.Planning,
	LaneId.Working,
	LaneId.Checking,
	LaneId.Pr,
]);

// The lane that holds stages of a role (ADR 0060); the one place the role to lane mapping lives.
export const laneOfRole = (role: ColumnRole): LaneId | undefined =>
	LANES.find((lane) => lane.role === role)?.id;
