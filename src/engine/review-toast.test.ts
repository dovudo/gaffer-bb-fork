import { describe, expect, it } from "vitest";
import type { ReviewReturn } from "../store/index.js";
import { returnToast } from "./review-toast.js";

const row = (returnedAt: number): ReviewReturn => ({
	taskId: "t1",
	reason: "r",
	round: 2,
	maxRounds: 6,
	returns: 1,
	returnedAt,
	pushedAt: null,
	dismissedAt: null,
});

describe("returnToast", () => {
	it("toasts a fresh return once, and never an old one", () => {
		const toasted = new Map<string, number>();
		const store = { getReviewReturn: () => row(1000) };

		expect(returnToast(store, toasted, "t1", 2000)).toEqual({
			reason: "r",
			round: 2,
			maxRounds: 6,
		});
		expect(returnToast(store, toasted, "t1", 3000)).toBeNull();
		expect(returnToast(store, new Map(), "t1", 1000 + 10 * 60_000)).toBeNull();
	});
});
