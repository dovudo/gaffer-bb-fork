import { describe, expect, it } from "vitest";
import {
	canDelete,
	deleteBlock,
	managerLists,
	relinkChoices,
} from "./project-manager.js";
import { ALL, project } from "./project-test-fixtures.js";

describe("managerLists", () => {
	it("splits active and archived projects and drops the all tracker", () => {
		const lists = managerLists([
			ALL,
			project("A"),
			project("B", { archived: true }),
			project("C"),
		]);

		expect(lists.active.map((item) => item.prefix)).toEqual(["A", "C"]);
		expect(lists.archived.map((item) => item.prefix)).toEqual(["B"]);
	});
});

describe("delete", () => {
	it("is offered only for an archived project with no tasks", () => {
		expect(canDelete({ archived: true, taskCount: 0 })).toBe(true);
		expect(canDelete({ archived: true, taskCount: 3 })).toBe(false);
		expect(canDelete({ archived: false, taskCount: 0 })).toBe(false);
		expect(canDelete({ taskCount: 0 })).toBe(false);
		expect(canDelete({ archived: true })).toBe(false);
	});

	it("says why it is not", () => {
		expect(deleteBlock({ archived: false, taskCount: 0 })).toContain("Archive");
		expect(deleteBlock({ archived: true, taskCount: 1 })).toContain("1 task;");
		expect(deleteBlock({ archived: true, taskCount: 4 })).toContain("4 tasks");
		expect(deleteBlock({ archived: true, taskCount: 0 })).toBeNull();
	});
});

describe("relinkChoices", () => {
	it("names each bb project with its host and marks the current one", () => {
		expect(
			relinkChoices(
				[
					{ id: "proj_a", name: "Alpha", hostName: "Server" },
					{ id: "proj_b", name: "Beta", hostName: null },
				],
				"proj_b",
			),
		).toEqual([
			{ id: "proj_a", label: "Alpha · Server", current: false },
			{ id: "proj_b", label: "Beta (current)", current: true },
		]);
	});
});
