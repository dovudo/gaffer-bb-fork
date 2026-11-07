// A hard-coded control that runs effects: hidden unless shows(hiddenEffects, buttonId) holds, and faced by
// buttonFace over its first effect, so a pinned label or tone replaces the literal (ADR 0024).
import type { ComponentProps } from "react";
import {
	BUTTON_EFFECTS,
	type ButtonId,
	type LayoutAction,
} from "../../../src/board/ui.js";
import { buttonFace, type Face, shows } from "../../../src/ui/index.js";
import { Button } from "../../shared/index.js";

export const FacedButton = (
	props: Omit<ComponentProps<typeof Button>, "tone" | "children"> & {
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
		<Button {...rest} tone={face.tone}>
			{text ? text(face.label) : face.label}
		</Button>
	);
};
