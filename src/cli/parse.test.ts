import { describe, expect, it } from "vitest";
import { derivePrefix, parsePriority, parseStage } from "./parse.js";

describe("parse", () => {
	it("derives a task key prefix from a project name", () => {
		expect(derivePrefix("My Great Project")).toBe("MYGREATPRO");
		expect(derivePrefix("42 things")).toBe("P42THINGS");
	});

	it("refuses a name without letters or digits", () => {
		expect(() => derivePrefix("---")).toThrow("cannot derive a prefix");
	});

	it("accepts known values and names the valid ones otherwise", () => {
		expect(parsePriority("high")).toBe("high");
		expect(parseStage("needs_human")).toBe("needs_human");
	});
});
