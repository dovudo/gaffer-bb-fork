import { expect, it } from "vitest";
import { needsYou } from "./needs-you.js";

it("a card needs you exactly when the server marked its stage as calling for a person", () => {
	expect(needsYou({ attention: true })).toBe(true);
	expect(needsYou({ attention: false })).toBe(false);
});
