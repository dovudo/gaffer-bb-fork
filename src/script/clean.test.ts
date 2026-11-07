import { describe, expect, it } from "vitest";
import { cleanText, wellFormed } from "./clean.js";

describe("cleanText", () => {
	it("removes NUL and the ESC of an ANSI sequence, keeping its text", () => {
		expect(cleanText("a\0b \u001b[31mred")).toBe("ab [31mred");
	});

	it("keeps LF and TAB and turns CRLF and a lone CR into LF", () => {
		expect(cleanText("a\tb\r\nc\rd\n")).toBe("a\tb\nc\nd\n");
	});

	it("replaces lone surrogates and keeps an emoji", () => {
		const text = cleanText("x\uD800y\uDC00z 🙂");

		expect(text).toBe("x�y�z 🙂");
		expect(JSON.parse(JSON.stringify(text))).toBe(text);
	});
});

describe("wellFormed", () => {
	it("leaves well-formed text alone", () => {
		expect(wellFormed("plain 🙂")).toBe("plain 🙂");
	});
});
