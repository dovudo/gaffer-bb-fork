import { describe, expect, it } from "vitest";
import {
	MAX_OUTAGE_RETRIES,
	OUTAGE_DELAY_MS,
	outageNext,
	outageState,
} from "./outage.js";

describe("outageNext", () => {
	it("is unknown until a pass has seen this stop", () => {
		const state = outageState();

		expect(outageNext(state, "t1", 4)).toBeNull();
		state.seen.set("t1", { counter: 3, at: 0 });
		expect(outageNext(state, "t1", 4)).toBeNull();
	});

	it("names the time and the attempt of the next retry", () => {
		const state = outageState();

		state.seen.set("t1", { counter: 4, at: 10_000 });
		expect(outageNext(state, "t1", 4)).toEqual({
			at: 10_000 + OUTAGE_DELAY_MS,
			attempt: 1,
			of: MAX_OUTAGE_RETRIES,
		});

		state.retries.set("t1", 1);
		expect(outageNext(state, "t1", 4)?.attempt).toBe(2);
	});

	it("has no time once the retries are used up", () => {
		const state = outageState();

		state.seen.set("t1", { counter: 4, at: 0 });
		state.retries.set("t1", MAX_OUTAGE_RETRIES);
		expect(outageNext(state, "t1", 4)).toEqual({
			at: null,
			attempt: MAX_OUTAGE_RETRIES,
			of: MAX_OUTAGE_RETRIES,
		});
	});
});
