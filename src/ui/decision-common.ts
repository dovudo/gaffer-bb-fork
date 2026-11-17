import type { BriefInput } from "./decision-types.js";

export const ANSWER = "answer";
export const REWORK = "rework";

export const offers = (input: BriefInput, effect: string) =>
	input.actions.some((action) => action.effect === effect);

// The fields every brief but a stop's has the same.
export const base = (input: BriefInput) => ({
	recommendedId: null,
	why: null,
	folded: { reason: input.reason },
	conflict: false,
	retry: null,
});
