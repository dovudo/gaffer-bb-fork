import { describe, expect, it } from "vitest";
import { ApplyMode } from "../versions/index.js";
import { migrateCommand, versionHint } from "./flow-hints.js";
import { flowVersionOf } from "./flow-input.js";
import { parseMode } from "./parse.js";

describe("flow version input", () => {
	it("reads builtin as null and a positive integer as itself", () => {
		expect(flowVersionOf("builtin", "--base", "hint")).toBeNull();
		expect(flowVersionOf("3", "--base", "hint")).toBe(3);
	});

	it.each(["0", "-1", "x", "1.5", "9007199254740993", "9".repeat(400)])(
		"refuses %s as invalid_value",
		(input) => {
			expect(() => flowVersionOf(input, "--base", "hint")).toThrow(
				expect.objectContaining({ code: "invalid_value", hint: "hint" }),
			);
		},
	);

	it("parses the mode", () => {
		expect(parseMode("migrate")).toBe(ApplyMode.Migrate);
	});

	it("names the project in the migrate command and in a hint given --project", () => {
		expect(migrateCommand("ABC")).toBe(
			"bb gaffer-bb flow migrate --project ABC",
		);
		expect(versionHint(undefined)).toBe(
			"a version number from `bb gaffer-bb flow history`, or builtin",
		);
		expect(versionHint("XYZ")).toBe(
			"a version number from `bb gaffer-bb flow history --project XYZ`, or builtin",
		);
	});
});
