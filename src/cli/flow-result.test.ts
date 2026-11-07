import { describe, expect, it } from "vitest";
import { outcomeLines } from "./flow-result.js";

describe("outcome lines", () => {
	it("prints each non-empty list in order, unfinished included", () => {
		expect(
			outcomeLines({
				migrated: ["ABC-1", "ABC-2"],
				displaced: [],
				draining: ["ABC-3"],
				unfinished: ["ABC-4"],
			}),
		).toEqual([
			"migrated: ABC-1, ABC-2",
			"draining: ABC-3",
			"unfinished: ABC-4",
		]);
	});

	it("prints nothing when every list is empty", () => {
		expect(
			outcomeLines({
				migrated: [],
				displaced: [],
				draining: [],
				unfinished: [],
			}),
		).toEqual([]);
	});
});
