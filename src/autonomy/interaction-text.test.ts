import { describe, expect, it } from "vitest";
import { interactionText, isWaiting } from "./interaction-text.js";

describe("interactionText", () => {
	it("reads the prompts of a user question", () => {
		expect(
			interactionText({
				payload: {
					kind: "user_question",
					questions: [{ prompt: "Which DB?" }, { prompt: "Which port?" }],
				},
			}),
		).toBe("Which DB? / Which port?");
	});

	it("reads an approval's reason, else its command, else a plugin title", () => {
		expect(
			interactionText({
				payload: { kind: "approval", reason: "needs network" },
			}),
		).toBe("needs network");
		expect(
			interactionText({
				payload: {
					kind: "approval",
					reason: null,
					subject: { kind: "command", command: "rm -rf build" },
				},
			}),
		).toBe("rm -rf build");
		expect(
			interactionText({ payload: { kind: "plugin", title: "Pick a model" } }),
		).toBe("Pick a model");
	});

	it("is null for anything unreadable, and long text is cut", () => {
		expect(interactionText(null)).toBeNull();
		expect(interactionText({ payload: { kind: "approval" } })).toBeNull();
		expect(
			interactionText({
				payload: { kind: "approval", reason: "x".repeat(2000) },
			})?.length,
		).toBe(600);
	});

	it("counts an entry without a status or with pending as waiting", () => {
		expect(isWaiting({})).toBe(true);
		expect(isWaiting({ status: "pending" })).toBe(true);
		expect(isWaiting({ status: "resolved" })).toBe(false);
		expect(isWaiting("x")).toBe(false);
	});
});
