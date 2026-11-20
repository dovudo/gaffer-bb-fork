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

	it("writes a checked open PR's draft flag, checks and conflict (ADR 0075)", () => {
		expect(
			prChipText({
				number: 644,
				state: "OPEN",
				draft: true,
				checks: "pending",
				mergeable: "MERGEABLE",
			}),
		).toBe("PR #644 · draft · checks running");
		expect(
			prChipText({
				number: 644,
				state: "OPEN",
				draft: false,
				checks: "failing",
				mergeable: "CONFLICTING",
			}),
		).toBe("PR #644 · ready · checks failing · conflicts with base");
		expect(
			prChipText({ number: 644, state: "OPEN", draft: false, checks: "none" }),
		).toBe("PR #644 · ready");
	});

	it("captions the waiting stage and no other", () => {
		expect(stageCaption("pr_open")).toBe("PR waits for a check");
		expect(stageCaption("review")).toBe("");
	});
});
