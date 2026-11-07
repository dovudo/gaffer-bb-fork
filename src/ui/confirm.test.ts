import { describe, expect, it } from "vitest";
import { ButtonId, Tone } from "../board/ui.js";
import { CONFIRM_BUTTONS, confirmLabel, flowNeedsConfirm } from "./confirm.js";

describe("second-press confirmation", () => {
	it("covers the controls that merge or cancel, not the ones that already ask", () => {
		expect([...CONFIRM_BUTTONS].sort()).toEqual(
			[
				ButtonId.Adopt,
				ButtonId.Approve,
				ButtonId.Cancel,
				ButtonId.MarkMerged,
			].sort(),
		);
		expect(CONFIRM_BUTTONS.has(ButtonId.Revert)).toBe(false);
		expect(CONFIRM_BUTTONS.has(ButtonId.Retry)).toBe(false);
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
		expect(confirmLabel("Approve")).toBe("Точно? Approve");
	});
});
