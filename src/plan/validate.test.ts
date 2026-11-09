import { describe, expect, it } from "vitest";
import { PlanFlow } from "./types.js";
import { findCycle, inOrder, validatePlan } from "./validate.js";

const task = (ref: string, dependsOn: string[] = []) => ({
	ref,
	title: ref,
	description: `do ${ref}`,
	acceptance: [`${ref} works`],
	dependsOn,
	flow: PlanFlow.Code,
});
const plan = (...tasks: ReturnType<typeof task>[]) => ({
	summary: "s",
	tasks,
});

describe("validatePlan", () => {
	it("accepts a diamond", () => {
		const checked = validatePlan(
			plan(
				task("a"),
				task("b", ["a"]),
				task("c", ["a"]),
				task("d", ["b", "c"]),
			),
			15,
		);

		expect(checked.ok).toBe(true);
	});

	it.each([
		[
			"a cycle",
			plan(task("a", ["b"]), task("b", ["a"])),
			"dependency cycle: a -> b -> a",
		],
		[
			"a longer cycle",
			plan(task("a", ["c"]), task("b", ["a"]), task("c", ["b"])),
			"dependency cycle",
		],
		[
			"an unknown ref",
			plan(task("a", ["x"])),
			'depends on "x", which is not a ref',
		],
		["a self dependency", plan(task("a", ["a"])), "depends on itself"],
		[
			"a repeated dependency",
			plan(task("a"), task("b", ["a", "a"])),
			'lists "a" twice',
		],
		["a duplicate ref", plan(task("a"), task("a")), "more than one task"],
		["no tasks", plan(), "tasks"],
	])("refuses %s", (_name, input, text) => {
		const checked = validatePlan(input, 15);

		expect(checked.ok).toBe(false);
		expect(!checked.ok && checked.errors.join("\n")).toContain(text);
	});

	it("refuses more tasks than the limit, and lists every problem at once", () => {
		const checked = validatePlan(
			plan(task("a", ["zz"]), task("b"), task("c")),
			2,
		);

		expect(!checked.ok && checked.errors).toEqual([
			'task "a" depends on "zz", which is not a ref',
			"3 tasks; at most 2 are allowed",
		]);
	});

	it("refuses a blank acceptance line and a bad flow", () => {
		const checked = validatePlan(
			plan({ ...task("a"), acceptance: [" "], flow: "x" as PlanFlow }),
			15,
		);

		expect(!checked.ok && checked.errors.join("\n")).toContain("acceptance");
		expect(!checked.ok && checked.errors.join("\n")).toContain("flow");
	});
});

describe("findCycle and inOrder", () => {
	it("finds no cycle in a chain", () => {
		expect(findCycle([task("a"), task("b", ["a"])])).toBeNull();
	});

	it("orders dependencies first", () => {
		const ordered = inOrder([
			task("d", ["b", "c"]),
			task("b", ["a"]),
			task("c", ["a"]),
			task("a"),
		]);

		expect(ordered.map((item) => item.ref)).toEqual(["a", "b", "c", "d"]);
	});

	it("throws on a cycle instead of looping", () => {
		expect(() => inOrder([task("a", ["b"]), task("b", ["a"])])).toThrow(
			"cycle",
		);
	});
});
