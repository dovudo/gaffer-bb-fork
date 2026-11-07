import { expect, it } from "vitest";
import { activityEvent as event } from "./activity-fixture.js";
import { activityRows } from "./activity-rows.js";

const PASSED = event("T-1", 100, "gaffer", "Gaffer: checks passed");
const review = (seconds: number) =>
	event("T-1", seconds, "gaffer", "Gaffer: stage review");
const done = event("T-1", 100, "gaffer", "Gaffer: stage done");

// Each case: a stage row, one other event beside it, and whether the stage row stays.
it.each([
	["a Gaffer row of its task within 15 s", review(115), PASSED, false],
	["a Gaffer row just over 15 s away", review(115.001), PASSED, true],
	[
		"a Gaffer row of another task",
		review(100),
		{ ...PASSED, taskKey: "T-2" },
		true,
	],
	["a comment", done, event("T-1", 100, "agent", "Done"), true],
	[
		"another stage row",
		done,
		event("T-1", 100, "gaffer", "Gaffer: stage merging"),
		true,
	],
	[
		"a failure when it needs a human",
		event("T-1", 100, "gaffer", "Gaffer: stage needs_human"),
		event("T-1", 100, "gaffer", "Gaffer: verify failed"),
		true,
	],
] as const)("a stage row beside %s", (_name, stageRow, other, stays) => {
	expect(activityRows([stageRow, other])).toHaveLength(stays ? 2 : 1);
});
