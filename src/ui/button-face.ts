import { type LayoutAction, Tone } from "../board/ui.js";
import { FaceTone } from "./face-tone.js";
import type { Face, SpecFaceTone } from "./types-layout.js";

export const SPEC_BUTTON_TONE: Readonly<Record<Tone, SpecFaceTone>> =
	Object.freeze({
		[Tone.Primary]: FaceTone.Primary,
		[Tone.Secondary]: FaceTone.Default,
		[Tone.Destructive]: FaceTone.Danger,
	});

// A single-effect control's face: the pinned label when relabeled, SPEC_BUTTON_TONE[tone] when retoned,
// otherwise the literal's label and tone, so success, warning and ghost controls keep theirs (ADR 0024).
export const buttonFace = (
	actions: readonly LayoutAction[] | undefined,
	effect: string,
	literal: Face,
): Face => {
	const action = actions?.find((candidate) => candidate.effect === effect);

	return {
		label: action?.relabeled ? action.label : literal.label,
		tone: action?.retoned ? SPEC_BUTTON_TONE[action.tone] : literal.tone,
	};
};
