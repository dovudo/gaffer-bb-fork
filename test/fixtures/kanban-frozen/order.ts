import { StageName } from "../../../src/flow/index.js";

// Rows in no particular order; today's groupByColumn walks newestFirst (createdAt, then number, newest
// first) under each column in COLUMN_ORDER.
export const ORDER_ROWS = [
	{ key: "T-1", stage: StageName.Todo, createdAt: 10, number: 1 },
	{ key: "T-2", stage: StageName.Done, createdAt: 30, number: 2 },
	{ key: "T-3", stage: StageName.Todo, createdAt: 30, number: 3 },
	{ key: "T-4", stage: StageName.NeedsHuman, createdAt: 20, number: 4 },
	{ key: "T-5", stage: StageName.Todo, createdAt: 30, number: 5 },
	{ key: "T-6", stage: StageName.Backlog, createdAt: 5, number: 6 },
	{ key: "T-7", stage: StageName.Done, createdAt: 40, number: 7 },
	{ key: "T-8", stage: StageName.Review, createdAt: 1, number: 8 },
] as const;

// Today's groups, every column in board order, keys newest first.
export const FROZEN_ORDER: readonly (readonly [
	StageName,
	readonly string[],
])[] = [
	[StageName.Backlog, ["T-6"]],
	[StageName.Todo, ["T-5", "T-3", "T-1"]],
	[StageName.Claiming, []],
	[StageName.Building, []],
	[StageName.Verifying, []],
	[StageName.Review, ["T-8"]],
	[StageName.Merging, []],
	[StageName.NeedsHuman, ["T-4"]],
	[StageName.Done, ["T-7", "T-2"]],
	[StageName.Canceled, []],
];
