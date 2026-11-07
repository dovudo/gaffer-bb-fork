import { describe, expect, it } from "vitest";
import { type LayoutAction, Tone } from "../board/ui.js";
import { buttonFace } from "./button-face.js";
import { FaceTone } from "./face-tone.js";

const action = (fields: Partial<LayoutAction>): LayoutAction => ({
	effect: "approve",
	label: "Ship it",
	tone: Tone.Destructive,
	builtIn: true,
	needsComment: false,
	relabeled: false,
	retoned: false,
	...fields,
});
const LITERAL = { label: "Approve", tone: FaceTone.Success };

describe("buttonFace", () => {
	it("keeps the literal face without a changed action", () => {
		expect(buttonFace(undefined, "approve", LITERAL)).toEqual(LITERAL);
		expect(buttonFace([action({})], "approve", LITERAL)).toEqual(LITERAL);
		expect(
			buttonFace([action({ relabeled: true })], "cancel", LITERAL),
		).toEqual(LITERAL);
	});

	it("takes a changed label and a changed tone", () => {
		expect(
			buttonFace([action({ relabeled: true })], "approve", LITERAL),
		).toEqual({ label: "Ship it", tone: FaceTone.Success });
		expect(buttonFace([action({ retoned: true })], "approve", LITERAL)).toEqual(
			{ label: "Approve", tone: FaceTone.Danger },
		);
		expect(
			buttonFace(
				[action({ retoned: true, tone: Tone.Primary })],
				"approve",
				LITERAL,
			).tone,
		).toBe(FaceTone.Primary);
	});
});
