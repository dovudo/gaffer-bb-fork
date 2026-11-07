import { describe, expect, it } from "vitest";
import { kanbanMove } from "./moves.js";
import { isEffectName, isStageName } from "./rules.js";
import { EffectName, StageName } from "./types.js";

describe("names", () => {
	it("recognises stage and effect names", () => {
		expect(isStageName("needs_human")).toBe(true);
		expect(isStageName("nope")).toBe(false);
		expect(isEffectName("markMerged")).toBe(true);
		expect(isEffectName("nope")).toBe(false);
	});
});

// The unguarded candidate table; the pinned stage's listing is checked by moveEffect (src/engine).
describe("kanbanMove", () => {
	const table: [StageName, StageName, EffectName | null][] = [
		[StageName.Backlog, StageName.Todo, EffectName.Plan],
		[StageName.Backlog, StageName.Building, EffectName.Start],
		[StageName.Backlog, StageName.Canceled, EffectName.Cancel],
		[StageName.Backlog, StageName.Backlog, null],
		[StageName.Todo, StageName.Backlog, EffectName.Backlog],
		[StageName.Building, StageName.Todo, EffectName.Stop],
		[StageName.Building, StageName.Verifying, EffectName.Built],
		[StageName.Building, StageName.Review, null],
		[StageName.Review, StageName.Building, EffectName.Rework],
		[StageName.Review, StageName.Merging, EffectName.Approve],
		[StageName.NeedsHuman, StageName.Todo, EffectName.Retry],
		[StageName.NeedsHuman, StageName.Done, EffectName.MarkMerged],
		[StageName.Done, StageName.Todo, EffectName.Reopen],
		[StageName.Review, StageName.NeedsHuman, null],
		// Unguarded: a candidate the stage does not list is still returned.
		[StageName.Merging, StageName.Done, EffectName.Approve],
		[StageName.Done, StageName.Backlog, EffectName.Backlog],
	];

	it.each(table)("%s → %s is %s", (from, to, effect) => {
		expect(kanbanMove(from, to)).toBe(effect);
	});
});
