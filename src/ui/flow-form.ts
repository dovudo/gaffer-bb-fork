import type { LayoutAction } from "../board/ui.js";

// What a click on a Flow action does: a NeedsComment action opens its change form, or closes it when it
// is the one open; any other action runs at once and leaves the form as it is (ADR 0024).
export const flowPick = (
	asking: string | null,
	action: Pick<LayoutAction, "effect" | "needsComment">,
): { asking: string | null; run: boolean } => {
	if (!action.needsComment) {
		return { asking, run: true };
	}

	return {
		asking: asking === action.effect ? null : action.effect,
		run: false,
	};
};

// After runAction answers: a refusal stays shown with the form and its draft; success clears all three.
export const flowSettled = (
	form: { asking: string | null; comment: string },
	message: string | null,
) =>
	message === null
		? { asking: null, comment: "", error: null }
		: { ...form, error: message };
