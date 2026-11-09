import { describe, expect, it } from "vitest";
import { prChipText, prStateText, stageCaption } from "./pr-text.js";

describe("pull request text", () => {
	it("says what each gh state means", () => {
		expect(prStateText("OPEN")).toBe("open");
		expect(prStateText("MERGED")).toBe("merged");
		expect(prStateText("CLOSED")).toBe("closed unmerged");
		expect(prStateText(null)).toBe("status not checked");
	});

	it("writes the card chip", () => {
		expect(prChipText({ number: 12, state: "OPEN" })).toBe("PR #12 · open");
	});

	it("captions the waiting stage and no other", () => {
		expect(stageCaption("pr_open")).toBe("PR waits for a check");
		expect(stageCaption("review")).toBe("");
	});
});
