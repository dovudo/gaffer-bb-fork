import { describe, expect, it } from "vitest";
import { Priority } from "../contract/index.js";
import { briefInput } from "../intake/fixtures.js";
import type { Brief } from "../intake/types.js";
import {
	icomGroups,
	priorityLabel,
	riskLines,
	togglePriority,
} from "./methods.js";

const brief = (): Brief => briefInput() as unknown as Brief;

describe("togglePriority", () => {
	it("flips one criterion between must and want and leaves the rest", () => {
		const wanted = togglePriority(brief(), 1);

		expect(wanted.contract.criteria.map((item) => item.priority)).toEqual([
			Priority.Must,
			Priority.Want,
		]);
		expect(togglePriority(wanted, 1).contract.criteria[1]?.priority).toBe(
			Priority.Must,
		);
		expect(togglePriority(brief(), 9)).toEqual(brief());
	});

	it("labels", () => {
		expect(priorityLabel({ priority: Priority.Want })).toBe("Want");
		expect(priorityLabel({ priority: Priority.Must })).toBe("Must");
	});
});

describe("icomGroups", () => {
	it("gives the four labelled groups from the existing fields", () => {
		const groups = icomGroups(brief());

		expect(groups.map((group) => group.title)).toEqual([
			"Inputs",
			"Controls",
			"Outputs",
			"Mechanisms",
		]);
		expect(groups[0]?.items[0]).toContain("Send the usage report");
		expect(groups[1]?.items).toEqual([
			"Out of scope: Changing the report layout",
			"Gate (send): the first real send to the team",
			"Assumption: Timezone is UTC",
		]);
		expect(groups[2]?.items).toHaveLength(2);
		expect(groups[3]?.items[0]).toContain("c1 is checked by inspect");
		expect(groups.every((group) => group.present)).toBe(true);
	});

	it("shows a part that is missing as not present", () => {
		const input = brief();

		input.contract.gates = [];
		input.contract.assumptions = [];
		input.contract.outOfScope = [];

		expect(icomGroups(input)[1]?.present).toBe(false);
	});

	it("lists the risks", () => {
		expect(riskLines(brief())[0]).toBe(
			"The report is sent to the wrong channel (handled by gate)",
		);
	});
});
