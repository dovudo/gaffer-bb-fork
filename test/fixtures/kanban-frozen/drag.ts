import { StageName } from "../../../src/flow/index.js";

// Today's accepted drops (humanMove before ADR 0022), by the dragged card's stage; merging drags nowhere.
export const FROZEN_DROPS: Readonly<Record<StageName, readonly StageName[]>> = {
	[StageName.Backlog]: [StageName.Todo, StageName.Canceled],
	[StageName.Todo]: [StageName.Backlog, StageName.Canceled],
	[StageName.Claiming]: [StageName.Backlog, StageName.Todo, StageName.Canceled],
	[StageName.Building]: [StageName.Backlog, StageName.Todo, StageName.Canceled],
	[StageName.Verifying]: [
		StageName.Backlog,
		StageName.Todo,
		StageName.Canceled,
	],
	[StageName.Review]: [StageName.Backlog, StageName.Todo, StageName.Canceled],
	[StageName.Merging]: [],
	[StageName.NeedsHuman]: [
		StageName.Backlog,
		StageName.Todo,
		StageName.Canceled,
	],
	[StageName.Done]: [StageName.Backlog, StageName.Todo, StageName.Canceled],
	[StageName.Canceled]: [StageName.Backlog, StageName.Todo],
};
