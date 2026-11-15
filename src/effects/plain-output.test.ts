import { describe, expect, it } from "vitest";
import { failureOf } from "./checks.js";
import { plainOutput, tailLines } from "./plain-output.js";

const ESC = "\u001b";

describe("plainOutput", () => {
	it("removes colour sequences and carriage returns, keeps the text", () => {
		const coloured = `${ESC}[90m 25|${ESC}[39m   ${ESC}[35mconst${ESC}[39m stdout\r\n${ESC}[31m${ESC}[2m FAIL ${ESC}[22m${ESC}[39m a.test.ts`;

		expect(plainOutput(coloured)).toBe(" 25|   const stdout\n FAIL  a.test.ts");
	});

	it("removes a hyperlink sequence and leaves plain text alone", () => {
		expect(
			plainOutput(`${ESC}]8;;https://x${ESC}\\link${ESC}]8;;${ESC}\\`),
		).toBe("link");
		expect(plainOutput("plain [2/2] text")).toBe("plain [2/2] text");
	});
});

describe("plainOutput without the escape character", () => {
	it("removes colour codes a remote shell left without their escape", () => {
		expect(
			plainOutput(
				"[31m[1mError[22m: Test timed out in 5000ms.[39m [2/5] [1;32mok[0m",
			),
		).toBe("Error: Test timed out in 5000ms. [2/5] ok");
	});

	it("keeps brackets that are not colour codes", () => {
		expect(plainOutput("rows[12] items[3] [m] [12;x] [1234m]")).toBe(
			"rows[12] items[3] [m] [12;x] [1234m]",
		);
	});
});

describe("tailLines", () => {
	it("keeps a short text whole and starts a long one at a line boundary", () => {
		expect(tailLines("  one\ntwo  ", 100)).toBe("one\ntwo");
		expect(tailLines("first line\nsecond line\nthird", 20)).toBe(
			"second line\nthird",
		);
		expect(tailLines("x".repeat(30), 10)).toBe("x".repeat(10));
	});
});

describe("failureOf", () => {
	it("names the failed check and shows the end of its output without escapes", () => {
		const output = `${"noise\n".repeat(400)}${ESC}[31m FAIL ${ESC}[39m tests/a.test.ts\nTest Files  1 failed`;
		const failure = failureOf([
			{ name: "lint", ok: true, output: "" },
			{ name: "convex", ok: false, output },
		]);

		expect(failure).toMatch(/^convex:\n```\n/);
		expect(failure).toMatch(/\n```$/);
		expect(failure).toContain(" FAIL  tests/a.test.ts\nTest Files  1 failed");
		expect(failure).not.toContain(ESC);
		expect(failure?.length).toBeLessThan(1600);
		expect(failureOf([{ name: "lint", ok: true, output: "" }])).toBeNull();
		expect(failureOf([{ name: "lint", ok: false, output: "1 failed\n" }])).toBe(
			"lint: 1 failed",
		);
	});
});
