import { describe, expect, it } from "vitest";
import { draftFromPlanTask } from "./from-plan.js";
import { validateDraft } from "./validate.js";

describe("draftFromPlanTask", () => {
	it("makes each acceptance line an inspect criterion with the line as the way to check", () => {
		const draft = draftFromPlanTask({
			title: "Add export",
			description: "Export the table as CSV.",
			acceptance: ["CSV has a header row", "Large tables stream"],
		});

		expect(draft.goal).toBe("Add export\n\nExport the table as CSV.");
		expect(draft.criteria).toEqual([
			{
				id: "c1",
				text: "CSV has a header row",
				priority: "must",
				check: { kind: "inspect", how: "CSV has a header row" },
			},
			{
				id: "c2",
				text: "Large tables stream",
				priority: "must",
				check: { kind: "inspect", how: "Large tables stream" },
			},
		]);
		expect(validateDraft(draft).ok).toBe(true);
	});

	it("stays valid for the largest task a plan allows", () => {
		const draft = draftFromPlanTask({
			title: "t".repeat(200),
			description: "d".repeat(10_000),
			acceptance: Array.from({ length: 20 }, (_, index) => `line ${index}`),
		});

		expect(draft.goal).toHaveLength(5000);
		expect(validateDraft(draft).ok).toBe(true);
	});
});
