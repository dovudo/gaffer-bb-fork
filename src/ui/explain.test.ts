import { expect, it } from "vitest";
import { explainStop, showsConflictActions } from "./explain.js";

it("a rebase conflict is explained as a merge conflict with main", () => {
	expect(
		explainStop("rebasing on origin/main conflicts:\nCONFLICT a.js").title,
	).toBe("Merge failed: conflict with main");
});

it("conflict actions show only when the ledger row has conflictStop", () => {
	expect(showsConflictActions(null)).toBe(false);
	expect(showsConflictActions(undefined)).toBe(false);
	expect(showsConflictActions({ conflictStop: null })).toBe(false);
	expect(showsConflictActions({ conflictStop: 0 })).toBe(false);
	expect(showsConflictActions({ conflictStop: 1 })).toBe(true);
});

it("conflict text in the reason alone does not show conflict actions", () => {
	expect(
		explainStop("Merge failed: conflict with main, rebase needed").title,
	).toBe("Merge failed: conflict with main");
	expect(showsConflictActions(null)).toBe(false);
});
