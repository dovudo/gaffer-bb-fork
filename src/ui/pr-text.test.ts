import { describe, expect, it } from "vitest";
import { prChipText, prStateText, stageCaption } from "./pr-text.js";

describe("pull request text", () => {
	it("says what each gh state means", () => {
		expect(prStateText("OPEN")).toBe("открыт");
		expect(prStateText("MERGED")).toBe("влит");
		expect(prStateText("CLOSED")).toBe("закрыт без слияния");
		expect(prStateText(null)).toBe("статус не проверен");
	});

	it("writes the card chip", () => {
		expect(prChipText({ number: 12, state: "OPEN" })).toBe("PR #12 · открыт");
	});

	it("captions the waiting stage and no other", () => {
		expect(stageCaption("pr_open")).toBe("PR ждёт проверки");
		expect(stageCaption("review")).toBe("");
	});
});
