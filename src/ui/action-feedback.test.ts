import { describe, expect, it } from "vitest";
import { Tone } from "../board/ui.js";
import { actionRow } from "./action-row.js";
import { actionToast, movedBackToast, moveToast } from "./action-toast.js";
import { FaceTone } from "./face-tone.js";
import { isOwnEcho, OWN_ECHO_MS } from "./own-echo.js";
import { plainError } from "./plain-error.js";

const act = (effect: string, tone = Tone.Secondary) => ({ effect, tone });

describe("actionToast", () => {
	it("names the task and what happened", () => {
		expect(actionToast("approve", "TP-6")).toBe(
			"TP-6 approved; merging into main",
		);
		expect(actionToast("cancel", "TP-6")).toBe("TP-6 cancelled");
		expect(moveToast("TP-6", "Backlog")).toBe("TP-6 moved to Backlog");
		expect(movedBackToast("TP-6", "To start")).toBe("TP-6 is back in To start");
	});

	it("falls back to the action's own label", () => {
		expect(actionToast("toSecurity", "TP-6", "Send to security")).toBe(
			"TP-6: Send to security — done",
		);
	});
});

describe("plainError", () => {
	it("explains a stale write and a silent server with what to do next", () => {
		expect(plainError("Gaffer: cancel rejected (stale)")).toMatch(
			/^The task changed while you were deciding, so nothing ran\./,
		);
		expect(plainError("TypeError: Failed to fetch")).toMatch(
			/^Gaffer did not answer\. Check that the Gaffer plugin is running/,
		);
	});

	it("turns an action refused in the stage into plain words", () => {
		expect(plainError("Gaffer: Request changes is not allowed in todo")).toBe(
			"Request changes is not available while the task is in todo. The panel shows the actions it has now.",
		);
	});

	it("keeps a server sentence that already says what to do, without the prefix", () => {
		expect(
			plainError(
				"Gaffer: todo → review is not allowed; use Start or Back to backlog or Cancel",
			),
		).toBe(
			"Todo → review is not allowed; use Start or Back to backlog or Cancel.",
		);
		expect(plainError("Error: ")).toBe("Something went wrong. Try again.");
	});
});

describe("actionRow", () => {
	it("leads with the primary action and makes every other one an outline button", () => {
		const row = actionRow([act("rework"), act("approve", Tone.Primary)]);

		expect(row.shown.map((item) => [item.action.effect, item.tone])).toEqual([
			["approve", FaceTone.Primary],
			["rework", FaceTone.Default],
		]);
		expect(row.more).toEqual([]);
	});

	it("puts rare and destructive actions in the menu once the row is full", () => {
		const row = actionRow([
			act("checkPr", Tone.Primary),
			act("reworkPr"),
			act("markMerged"),
			act("cancel", Tone.Destructive),
		]);

		expect(row.shown.map((item) => item.action.effect)).toEqual([
			"checkPr",
			"reworkPr",
		]);
		expect(row.more.map((action) => action.effect)).toEqual([
			"markMerged",
			"cancel",
		]);
	});

	it("keeps a destructive action red when the row has room", () => {
		const row = actionRow([
			act("wakeNow", Tone.Primary),
			act("cancel", Tone.Destructive),
		]);

		expect(row.shown.at(-1)?.tone).toBe(FaceTone.Danger);
	});
});

describe("isOwnEcho", () => {
	it("is quiet only shortly after the person's own action", () => {
		expect(isOwnEcho(1_000, 1_000 + OWN_ECHO_MS - 1)).toBe(true);
		expect(isOwnEcho(1_000, 1_000 + OWN_ECHO_MS)).toBe(false);
		expect(isOwnEcho(undefined, 5)).toBe(false);
	});
});
