import { describe, expect, it } from "vitest";
import type { ReviewReturn } from "../store/index.js";
import { returnNoticeOf } from "./review-returns.js";

const row: ReviewReturn = {
	taskId: "t1",
	reason: "r",
	round: 2,
	maxRounds: 6,
	returns: 1,
	returnedAt: 5,
	pushedAt: null,
	dismissedAt: null,
};

describe("returnNoticeOf", () => {
	it("shows the last return while the task works on it", () => {
		expect(returnNoticeOf(row, "building", false)).toEqual({
			reason: "r",
			round: 2,
			maxRounds: 6,
			returns: 1,
			at: 5,
		});
	});

	it("hides it once dismissed, in Review, or when the task is closed", () => {
		expect(
			returnNoticeOf({ ...row, dismissedAt: 6 }, "building", false),
		).toBeUndefined();
		expect(returnNoticeOf(row, "review", true)).toBeUndefined();
		expect(returnNoticeOf(row, "canceled", false)).toBeUndefined();
		expect(returnNoticeOf(undefined, "building", false)).toBeUndefined();
	});
});
