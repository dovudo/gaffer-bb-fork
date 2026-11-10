import { describe, expect, it } from "vitest";
import {
	CHIPS_SHOWN,
	searchProjects,
	splitChips,
	stepOption,
} from "./project-chips.js";
import { project } from "./project-test-fixtures.js";

const many = (count: number) =>
	Array.from({ length: count }, (_, index) =>
		project(`P${String(index + 1).padStart(2, "0")}`),
	);
const prefixes = (list: readonly { prefix: string }[]) =>
	list.map((item) => item.prefix);
const counts = (open: Record<string, number>) =>
	Object.fromEntries(
		Object.entries(open).map(([prefix, count]) => [
			`id-${prefix}`,
			{ open: count, needYou: 0 },
		]),
	);

describe("splitChips", () => {
	it("keeps today's row of chips for up to six projects", () => {
		for (const size of [0, 1, 6]) {
			const split = splitChips(many(size), {}, []);

			expect(split.shown).toHaveLength(size);
			expect(split.more).toEqual([]);
		}
	});

	it("shows the five with most open tasks and puts the rest in the menu from seven projects", () => {
		const split = splitChips(
			many(7),
			counts({ P07: 9, P06: 8, P05: 7, P04: 6, P03: 5, P02: 1 }),
			[],
		);

		expect(prefixes(split.shown)).toEqual(["P03", "P04", "P05", "P06", "P07"]);
		expect(prefixes(split.more)).toEqual(["P01", "P02"]);
	});

	it("breaks a tie by list order", () => {
		const split = splitChips(many(8), {}, []);

		expect(prefixes(split.shown)).toEqual(["P01", "P02", "P03", "P04", "P05"]);
		expect(split.more).toHaveLength(3);
	});

	it("always shows the selected projects, in place of the least used", () => {
		const split = splitChips(
			many(8),
			counts({ P08: 9, P07: 8, P06: 7, P05: 6, P04: 5 }),
			["id-P01"],
		);

		expect(prefixes(split.shown)).toEqual(["P01", "P05", "P06", "P07", "P08"]);
		expect(prefixes(split.more)).toEqual(["P02", "P03", "P04"]);
	});

	it("still shows five chips when the selected project is also one of the busiest", () => {
		const split = splitChips(
			many(8),
			counts({ P08: 9, P07: 8, P06: 7, P05: 6, P04: 5 }),
			["id-P08"],
		);

		expect(prefixes(split.shown)).toEqual(["P04", "P05", "P06", "P07", "P08"]);
	});

	it("shows every selected project even when they are more than five", () => {
		const selected = many(8)
			.slice(0, 7)
			.map((item) => item.id);
		const split = splitChips(many(8), {}, selected);

		expect(split.shown).toHaveLength(7);
		expect(prefixes(split.more)).toEqual(["P08"]);
		expect(CHIPS_SHOWN).toBe(5);
	});

	it("keeps list order in both parts, so a chip does not jump when a count changes", () => {
		const split = splitChips(many(10), counts({ P10: 9, P02: 8 }), []);

		expect(prefixes(split.shown)).toEqual(["P01", "P02", "P03", "P04", "P10"]);
	});

	it("never loses or repeats a project", () => {
		const list = many(30);
		const split = splitChips(list, counts({ P20: 4 }), ["id-P30", "id-P29"]);

		expect([...prefixes(split.shown), ...prefixes(split.more)].sort()).toEqual(
			prefixes(list),
		);
	});
});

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
