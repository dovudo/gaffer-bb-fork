import { describe, expect, it } from "vitest";
import { ButtonId, Tone } from "../board/ui.js";
import {
	actionNeedsConfirm,
	CONFIRM_BUTTONS,
	flowNeedsConfirm,
} from "./confirm.js";

describe("which controls ask first", () => {
	it("covers the controls that merge, cancel or throw the branch away, not the ones that ask in their own panel", () => {
		expect([...CONFIRM_BUTTONS].sort()).toEqual(
			[
				ButtonId.Adopt,
				ButtonId.Approve,
				ButtonId.Cancel,
				ButtonId.MarkMerged,
				ButtonId.Rebuild,
				ButtonId.Retry,
			].sort(),
		);
		expect(CONFIRM_BUTTONS.has(ButtonId.Revert)).toBe(false);
		expect(CONFIRM_BUTTONS.has(ButtonId.ResolveConflicts)).toBe(false);
	});

	it("asks for spec actions that merge, drop work or are destructive", () => {
		expect(flowNeedsConfirm({ effect: "mergeNow", tone: Tone.Primary })).toBe(
			true,
		);
		expect(
			flowNeedsConfirm({ effect: "approve_sol", tone: Tone.Primary }),
		).toBe(true);
		expect(flowNeedsConfirm({ effect: "wipe", tone: Tone.Destructive })).toBe(
			true,
		);
		expect(
			flowNeedsConfirm({ effect: "toSecurity", tone: Tone.Secondary }),
		).toBe(false);
	});

	it("also asks for Flow actions that close the task or redo its work, never for one that opens a form", () => {
		expect(actionNeedsConfirm({ effect: "accept", tone: Tone.Primary })).toBe(
			true,
		);
		expect(actionNeedsConfirm({ effect: "retry", tone: Tone.Primary })).toBe(
			true,
		);
		expect(actionNeedsConfirm({ effect: "wakeNow", tone: Tone.Primary })).toBe(
			false,
		);
		expect(
			actionNeedsConfirm({
				effect: "cancel",
				tone: Tone.Destructive,
				needsComment: true,
			}),
		).toBe(false);
	});
});
