import { describe, expect, it } from "vitest";
import { answerReason, plainSteerText, steerText } from "./steer.js";

describe("steer texts", () => {
	it("keeps the rework and verify wording as it was", () => {
		expect(steerText("changes requested: fix it", "/wt", "gaffer/x")).toBe(
			"Verify failed / changes requested: changes requested: fix it. Fix it in /wt and commit. Work ONLY in /wt (cd there first), commit your changes on branch gaffer/x, do not push, do not switch branches. Do not change the task status yourself. When finished, just stop: Gaffer verifies and merges automatically.",
		);
		expect(steerText(null, "/wt", "gaffer/x")).toContain(
			"changes requested: continue the task.",
		);
		expect(plainSteerText("tests fail", "/dir")).toMatch(
			/^Changes requested: tests fail\. Work in \/dir/,
		);
	});

	it("steers a person's answer as an answer, with and without git", () => {
		const reason = answerReason("use staging");

		expect(steerText(reason, "/wt", "gaffer/x")).toMatch(
			/^The person answered your question: use staging\. Continue the task in \/wt and commit\. Work ONLY in \/wt/,
		);
		expect(plainSteerText(reason, "/dir")).toMatch(
			/^The person answered your question: use staging\. Continue the task\. Work in \/dir/,
		);
	});
});
