import { describe, expect, it } from "vitest";
import { countsText, projectCounts } from "./project-counts.js";

const row = (tracker: string, stage: string, attention = false) => ({
	tracker,
	stage,
	attention,
});

describe("projectCounts", () => {
	it("counts open tasks and those that need you, per project, not closed ones", () => {
		const counts = projectCounts([
			row("a", "building"),
			row("a", "review", true),
			row("a", "done"),
			row("a", "canceled"),
			row("b", "backlog"),
			{
				tracker: "b",
				stage: "building",
				attention: false,
				effectError: { effect: "x" },
			},
			{ stage: "building", attention: false },
		]);

		expect(counts).toEqual({
			a: { open: 2, needYou: 1 },
			b: { open: 2, needYou: 1 },
		});
	});

	it("has no entry for a project without rows", () => {
		expect(projectCounts([])).toEqual({});
	});
});

describe("countsText", () => {
	it("reads as the panel shows it", () => {
		expect(countsText({ open: 3, needYou: 1 })).toBe("3 open · 1 need you");
		expect(countsText({ open: 3, needYou: 0 })).toBe("3 open");
		expect(countsText({ open: 0, needYou: 0 })).toBe("no open tasks");
		expect(countsText(undefined)).toBe("no open tasks");
	});
});
