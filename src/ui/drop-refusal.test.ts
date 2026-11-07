import { expect, it } from "vitest";
import { dropRefusal } from "./drop-refusal.js";

it("a locked card says it waits for the merge, whatever the target", () => {
	expect(dropRefusal("BBP-1", true)).toMatch(
		/BBP-1 is approved and waits for the merge/,
	);
});

it("other allowed drops go ahead", () => {
	expect(dropRefusal("BBP-3", false)).toBe(null);
});
