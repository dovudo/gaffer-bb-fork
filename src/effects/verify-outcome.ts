import type { Result } from "gaffer";
import type { BoardData, Review } from "../flow/index.js";
import { needsHuman } from "./shared.js";
import type { VerifyParams } from "./types.js";

export const outcome = (
	review: Review,
	failure: string | null,
	attempts: number,
	maxAttempts: number,
	{ pass, retry }: VerifyParams,
): Result<BoardData> => {
	if (!failure) {
		return {
			data: (latest) => ({ ...latest, review, reason: null }),
			goto: pass,
		};
	}

	if (attempts < maxAttempts) {
		return {
			data: (latest) => ({
				...latest,
				attempts,
				review,
				reason: `verify failed: ${failure}`,
			}),
			goto: retry,
		};
	}

	return needsHuman(`verify failed after ${attempts} attempts: ${failure}`);
};
