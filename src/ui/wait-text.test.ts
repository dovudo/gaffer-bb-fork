import { describe, expect, it } from "vitest";
import { utcText, waitingLine } from "./wait-text.js";

describe("waitingLine", () => {
	it("says when and what for", () => {
		expect(
			waitingLine({
				until: "2026-03-10T12:30:00Z",
				waitFor: "ready.txt has ok",
			}),
		).toBe("Waiting until 2026-03-10 12:30 UTC · ready.txt has ok");
	});

	it("leaves out the separator when there is nothing to check", () => {
		expect(waitingLine({ until: "2026-03-10T12:30:00Z", waitFor: null })).toBe(
			"Waiting until 2026-03-10 12:30 UTC",
		);
	});

	it("uses the given formatter and keeps an unreadable time as it is", () => {
		expect(
			waitingLine(
				{ until: "2026-03-10T12:30:00Z", waitFor: "x" },
				() => "noon",
			),
		).toBe("Waiting until noon · x");
		expect(utcText("soon")).toBe("soon");
	});
});
