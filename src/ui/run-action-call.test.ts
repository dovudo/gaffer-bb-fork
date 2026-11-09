import { describe, expect, it } from "vitest";
import { runActionCall } from "./run-action-call.js";

describe("runActionCall", () => {
	it("leaves the comment key out when there is none", () => {
		const input = runActionCall("T-1", 3, "start");

		expect(input).toEqual({ key: "T-1", version: 3, effect: "start" });
		expect(Object.keys(input)).not.toContain("comment");
	});

	it("carries the comment of a NeedsComment action", () => {
		expect(runActionCall("T-1", 3, "rework", "fix it")).toEqual({
			key: "T-1",
			version: 3,
			effect: "rework",
			comment: "fix it",
		});
	});

	it("is valid JSON with no undefined values", () => {
		const input = runActionCall("T-1", 3, "start", undefined);

		expect(JSON.parse(JSON.stringify(input))).toEqual(input);
	});
});
