import { describe, expect, it } from "vitest";
import { searchProjects, stepOption } from "./project-chips.js";
import { project } from "./project-test-fixtures.js";

const prefixes = (list: readonly { prefix: string }[]) =>
	list.map((item) => item.prefix);
describe("searchProjects", () => {
	const list = [
		project("GDM2", { projectName: "Demo Games" }),
		project("TPOPS", { projectName: "Ops", projectId: "proj_server" }),
	];

	it("matches prefix, name and bb project id, ignoring case and spaces", () => {
		expect(prefixes(searchProjects(list, " gdm "))).toEqual(["GDM2"]);
		expect(prefixes(searchProjects(list, "OPS"))).toEqual(["TPOPS"]);
		expect(prefixes(searchProjects(list, "games"))).toEqual(["GDM2"]);
		expect(prefixes(searchProjects(list, "proj_server"))).toEqual(["TPOPS"]);
		expect(searchProjects(list, "zzz")).toEqual([]);
	});

	it("returns every project for an empty search", () => {
		expect(searchProjects(list, "  ")).toHaveLength(2);
	});
});

describe("stepOption", () => {
	it("moves with the arrows and stays inside the list", () => {
		expect(stepOption(0, "ArrowDown", 3)).toBe(1);
		expect(stepOption(2, "ArrowDown", 3)).toBe(2);
		expect(stepOption(1, "ArrowUp", 3)).toBe(0);
		expect(stepOption(0, "ArrowUp", 3)).toBe(0);
		expect(stepOption(1, "Home", 3)).toBe(0);
		expect(stepOption(1, "End", 3)).toBe(2);
		expect(stepOption(1, "a", 3)).toBe(1);
		expect(stepOption(0, "ArrowDown", 0)).toBe(-1);
	});
});
