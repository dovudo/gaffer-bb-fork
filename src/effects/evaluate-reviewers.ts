import { DEFAULT_REVIEWERS, type Reviewer } from "./ai-review-reviewers.js";
import type { EvaluateParams } from "./types.js";

// The candidate evaluators in order. Without a list: the default strong pair of the AI review. The builder's own
// model is skipped by checkReviewer, so the judge is never the author. `fallback: false` keeps only the first.
export const evaluatorsOf = (params: EvaluateParams): Reviewer[] => {
	const listed: {
		provider: string;
		model: string;
		reasoning?: Reviewer["reasoning"] | undefined;
		permission?: Reviewer["permission"] | undefined;
	}[] = params.reviewers ?? [...DEFAULT_REVIEWERS];
	const used = params.fallback ? listed : listed.slice(0, 1);

	return used.map((entry) => ({
		provider: entry.provider,
		model: entry.model,
		reasoning: entry.reasoning ?? params.reasoning,
		permission: entry.permission ?? params.permission,
	}));
};
