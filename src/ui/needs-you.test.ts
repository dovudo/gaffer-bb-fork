import { expect, it } from "vitest";
import { needsYou } from "./needs-you.js";

it("a card needs you exactly when the server marked its stage as calling for a person", () => {
	expect(needsYou({ attention: true })).toBe(true);
	expect(needsYou({ attention: false })).toBe(false);
});

it("a card with a triage proposal needs you in any stage", () => {
	expect(
		needsYou({ attention: false, proposal: { id: "p", summary: "s" } }),
	).toBe(true);
	expect(needsYou({ attention: false, proposal: null })).toBe(false);
});
