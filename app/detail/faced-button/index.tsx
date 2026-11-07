// A hard-coded control that runs effects: hidden unless shows(hiddenEffects, buttonId) holds, and faced by
// buttonFace over its first effect, so a pinned label or tone replaces the literal (ADR 0024). Controls in
// CONFIRM_BUTTONS (approve, adopt, mark merged, cancel) run on a second press only.
import type { ComponentProps } from "react";
import {
	BUTTON_EFFECTS,
	type ButtonId,
	type LayoutAction,
} from "../../../src/board/ui.js";
import {
	buttonFace,
	CONFIRM_BUTTONS,
	type Face,
	shows,
} from "../../../src/ui/index.js";
import { ConfirmButton } from "../../shared/index.js";

export const FacedButton = (
	props: Omit<
		ComponentProps<typeof ConfirmButton>,
		"tone" | "label" | "confirm"
	> & {
		hiddenEffects: readonly string[];
		actions: readonly LayoutAction[];
		buttonId: ButtonId;
		literal: Face;
		// The shown text from the face's label, e.g. with a suffix.
		text?: (label: string) => string;
	},
) => {
	const { hiddenEffects, actions, buttonId, literal, text, ...rest } = props;

	if (!shows(hiddenEffects, buttonId)) {
		return null;
	}

	const face = buttonFace(actions, BUTTON_EFFECTS[buttonId][0], literal);

	return (
		<ConfirmButton
			{...rest}
			tone={face.tone}
			confirm={CONFIRM_BUTTONS.has(buttonId)}
			label={text ? text(face.label) : face.label}
		/>
	);
};
