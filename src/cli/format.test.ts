import { describe, expect, it } from "vitest";
import { detail, oneLine, reply, table } from "./format.js";

describe("format", () => {
	it("flattens whitespace", () => {
		expect(oneLine("a\n  b\tc ")).toBe("a b c");
		expect(oneLine(null)).toBe("");
	});

	it("aligns table columns and leaves the last one loose", () => {
		const text = table(
			["KEY", "TITLE"],
			[
				["ABC-1", "One"],
				["ABC-22", "Two"],
			],
			"none",
		);

		expect(text).toBe("KEY     TITLE\nABC-1   One\nABC-22  Two");
		expect(table(["KEY"], [], "none")).toBe("none");
	});

	it("aligns detail labels", () => {
		expect(
			detail([
				["A", 1],
				["Long", "x"],
			]),
		).toBe("A     1\nLong  x");
	});

	it("replies with JSON or text", () => {
		expect(reply(true, { a: 1 }, "text")).toEqual({
			exitCode: 0,
			stdout: '{"a":1}',
		});
		expect(reply(false, { a: 1 }, "text")).toEqual({
			exitCode: 0,
			stdout: "text",
		});
	});
});
