import { describe, expect, it } from "vitest";
import { Column } from "../board/ui.js";
import {
	MERGING_REFUSAL,
	STOP_COLUMNS,
	stopAvailability,
	stopLoss,
	stopRefusal,
} from "./stop.js";

describe("stop", () => {
	it("Claiming, Building, Verifying and Human review are stoppable", () => {
		expect(STOP_COLUMNS).toEqual([
			Column.Claiming,
			Column.Building,
			Column.Verifying,
			Column.Review,
		]);
		for (const column of STOP_COLUMNS) {
			expect(stopAvailability(column)).toEqual({ available: true });
			expect(stopRefusal(column)).toBe(null);
		}
	});

	it("Merging and a resolve row cannot be stopped", () => {
		expect(stopRefusal(Column.Merging)).toBe(MERGING_REFUSAL);
		expect(MERGING_REFUSAL).toBe("Merging into main — cannot be stopped");
		expect(stopAvailability(Column.Building, "resolve")).toEqual({
			available: false,
			reason: MERGING_REFUSAL,
		});
		expect(stopRefusal(Column.Building, "impl")).toBe(null);
	});

	it("other columns have nothing to stop", () => {
		expect(stopAvailability(Column.Todo).available).toBe(false);
		expect(stopRefusal(Column.Done)).toMatch(/can be stopped/);
	});

	it("the confirmation names what is lost and that the branch is kept", () => {
		for (const column of STOP_COLUMNS) {
			expect(stopLoss(column)).toMatch(/branch is kept/);
		}
		expect(stopLoss(Column.Building)).toMatch(/uncommitted work/);
		expect(stopLoss(Column.Review)).toMatch(/review packet/);
		expect(stopLoss(Column.Todo)).toBe("");
	});
});
