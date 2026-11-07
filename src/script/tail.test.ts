import { describe, expect, it } from "vitest";
import { appendTail, emptyTail, finishTail } from "./tail.js";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("tail", () => {
	it("keeps everything under the cap", () => {
		const buffer = appendTail(
			appendTail(emptyTail(), bytes("ab"), 8),
			bytes("cd"),
			8,
		);

		expect(finishTail(buffer)).toEqual({ text: "abcd", truncated: false });
	});

	it("keeps the last bytes over the cap", () => {
		const buffer = appendTail(emptyTail(), bytes("abcdefgh"), 3);

		expect(finishTail(buffer)).toEqual({ text: "fgh", truncated: true });
	});

	it("turns a split leading character into U+FFFD", () => {
		const buffer = appendTail(emptyTail(), bytes("é!"), 2);

		expect(finishTail(buffer)).toEqual({ text: "�!", truncated: true });
	});
});
