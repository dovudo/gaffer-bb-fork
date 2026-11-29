import { describe, expect, it } from "vitest";
import { BriefState } from "../store/brief-state.js";
import { ownerBrief, TPG4 } from "./accept-fixtures.js";
import { sameStop } from "./accept-fresh.js";

const stop = (stage: string, brief = TPG4) => ({
	stage,
	brief: { state: BriefState.Ready, since: 1, brief },
});

describe("the check right before a task runs (ADR 0090)", () => {
	it("runs only while the task is at the stop, question and recommendation the dialog showed", () => {
		const moved = ownerBrief("Другой вопрос?", TPG4.options);

		expect(sameStop(stop("needs_human"), stop("needs_human"))).toBe(true);
		expect(sameStop(stop("needs_human"), stop("review"))).toBe(false);
		expect(sameStop(stop("needs_human"), stop("needs_human", moved))).toBe(
			false,
		);
		expect(
			sameStop(
				stop("needs_human"),
				stop("needs_human", { ...TPG4, recommended: 1 }),
			),
		).toBe(false);
		expect(
			sameStop(stop("needs_human"), { stage: "needs_human", brief: null }),
		).toBe(false);
	});
});
