import { expect, it } from "vitest";
import { activityEvent as event } from "./activity-fixture.js";
import { activityRows } from "./activity-rows.js";

it("reads Gaffer rows through systemLine and keeps comments as written", () => {
	const rows = activityRows([
		event("T-1", 40, "gaffer", "Gaffer: checks passed"),
		event("T-1", 30, "gaffer", "Gaffer: verify failed"),
		event("T-1", 20, "gaffer", "Revert by You"),
		event("T-1", 10, "agent", "Done, branch pushed"),
	]);

	expect(
		rows.map(({ actor, text, tone, comment }) => [actor, text, tone, comment]),
	).toEqual([
		["gaffer", "Checks passed", "good", false],
		["gaffer", "Verify failed", "bad", false],
		["you", "Revert", "warn", false],
		["agent", "Done, branch pushed", "neutral", true],
	]);
});

it("marks where a run of one task's kept rows starts", () => {
	const rows = activityRows([
		event("T-1", 300, "you", "one"),
		event("T-2", 200, "gaffer", "Gaffer: stage review"),
		event("T-2", 200, "gaffer", "Gaffer: checks passed"),
		event("T-2", 100, "you", "two"),
		event("T-1", 50, "you", "three"),
	]);

	expect(rows.map((row) => row.firstOfRun)).toEqual([true, true, false, true]);
});
