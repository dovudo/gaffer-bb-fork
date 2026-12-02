import { describe, expect, it } from "vitest";
import { Priority } from "../store/index.js";
import { parseTeamProjects, priorityOf, projectForTeam } from "./mapping.js";
import { identifiersIn, tasksByIdentifier } from "./match.js";

describe("identifiers in a task's text", () => {
	it("finds whole identifiers only", () => {
		expect(
			identifiersIn(
				"TRA-463: fix the panel (see dem-413, XTRA-9, TRA-4630x, TRA-1)",
			),
		).toEqual(["TRA-463", "DEM-413", "XTRA-9", "TRA-1"]);
		expect(identifiersIn("TRA-12345")).toEqual(["TRA-12345"]);
		expect(identifiersIn("9TRA-5 abcdefghijklTRA-6")).toEqual([]);
		expect(identifiersIn("TRA-12 and TRA-123")).not.toContain("TRA-1234");
	});

	it("maps each identifier to the first task naming it, in title or description", () => {
		const found = tasksByIdentifier([
			{ id: "a", title: "TRA-1: one", description: "" },
			{ id: "b", title: "other", description: "Linear: TRA-2 and TRA-1" },
		]);

		expect([...found]).toEqual([
			["TRA-1", "a"],
			["TRA-2", "b"],
		]);
	});
});

describe("team to project", () => {
	const projects = [
		{ id: "p1", prefix: "TP", archivedAt: null },
		{ id: "p2", prefix: "OPS", archivedAt: null },
		{ id: "p3", prefix: "OLD", archivedAt: "2026-01-01" },
	];

	it("reads TEAM=PREFIX pairs and skips bad ones", () => {
		expect([...parseTeamProjects("TRA=TP\n ops = tpops ,bad, =X")]).toEqual([
			["TRA", "TP"],
			["OPS", "TPOPS"],
		]);
	});

	it("uses the setting, else the project named like the team, never an archived one", () => {
		const mapping = parseTeamProjects("TRA=TP,ARC=OLD");

		expect(projectForTeam("TRA", mapping, projects)?.id).toBe("p1");
		expect(projectForTeam("OPS", mapping, projects)?.id).toBe("p2");
		expect(projectForTeam("ARC", mapping, projects)).toBeNull();
		expect(projectForTeam("ENG", mapping, projects)).toBeNull();
	});

	it("maps Linear priorities", () => {
		expect([0, 1, 2, 3, 4, 9].map(priorityOf)).toEqual([
			Priority.None,
			Priority.Urgent,
			Priority.High,
			Priority.Medium,
			Priority.Low,
			Priority.None,
		]);
	});
});
