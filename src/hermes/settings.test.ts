import { expect, it } from "vitest";
import { HermesReview, hermesReviewEnabled } from "./settings.js";

it.each([
	[HermesReview.Auto, false, false],
	[HermesReview.Auto, true, true],
	[HermesReview.On, false, true],
	[HermesReview.Off, true, false],
])(
	"sets Hermes review to %s with an existing mirror of %s",
	(mode, existing, enabled) => {
		expect(hermesReviewEnabled(mode, () => existing)).toBe(enabled);
	},
);
