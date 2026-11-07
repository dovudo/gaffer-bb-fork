import { expect, it } from "vitest";
import { isInlineImageRef } from "./attachment-ref.js";

const ORIGIN = "http://localhost:4000";

it("data: images and same-origin URLs load inline", () => {
	expect(isInlineImageRef("data:image/png;base64,AAAA", ORIGIN)).toBe(true);
	expect(isInlineImageRef(" DATA:image/gif;base64,AAAA", ORIGIN)).toBe(true);
	expect(
		isInlineImageRef("http://localhost:4000/attachments/shot.png", ORIGIN),
	).toBe(true);
});

it("third-party, other-port and other-scheme URLs do not load inline", () => {
	expect(isInlineImageRef("https://evil.test/shot.png", ORIGIN)).toBe(false);
	expect(isInlineImageRef("http://localhost:4001/shot.png", ORIGIN)).toBe(
		false,
	);
	expect(isInlineImageRef("https://localhost:4000/shot.png", ORIGIN)).toBe(
		false,
	);
	expect(
		isInlineImageRef("http://localhost:4000.evil.test/shot.png", ORIGIN),
	).toBe(false);
});

it("non-image data:, relative and malformed refs do not load inline", () => {
	expect(isInlineImageRef("data:text/html,<b>x</b>", ORIGIN)).toBe(false);
	expect(isInlineImageRef("/attachments/shot.png", ORIGIN)).toBe(false);
	expect(isInlineImageRef("http://", ORIGIN)).toBe(false);
	expect(isInlineImageRef("https://x.test/shot.png", "null")).toBe(false);
});
