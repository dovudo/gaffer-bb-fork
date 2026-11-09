import { describe, expect, it } from "vitest";
import {
	DEFAULT_BATCH,
	DEFAULT_MAX_ERRORS,
	DEFAULT_POLL_SECONDS,
	PR_WATCH_SETTINGS,
	prWatchConfig,
} from "./watch-settings.js";

describe("prWatchConfig", () => {
	it("uses the defaults: 60 s, 5 errors, 5 tasks per pass", () => {
		expect(prWatchConfig({})).toEqual({
			pollSeconds: DEFAULT_POLL_SECONDS,
			maxErrors: DEFAULT_MAX_ERRORS,
			batch: DEFAULT_BATCH,
		});
		expect([DEFAULT_POLL_SECONDS, DEFAULT_MAX_ERRORS, DEFAULT_BATCH]).toEqual([
			60, 5, 5,
		]);
		expect(PR_WATCH_SETTINGS.prPollSeconds.default).toBe(60);
		expect(PR_WATCH_SETTINGS.prPollMaxErrors.default).toBe(5);
	});

	it("reads 0 as off and keeps whole numbers", () => {
		expect(
			prWatchConfig({ prPollSeconds: 0, prPollMaxErrors: 3 }),
		).toMatchObject({ pollSeconds: 0, maxErrors: 3 });
		expect(prWatchConfig({ prPollSeconds: 120 }).pollSeconds).toBe(120);
	});

	it("falls back to the defaults for values that make no sense", () => {
		for (const bad of [-1, 1.5, Number.NaN, null]) {
			expect(prWatchConfig({ prPollSeconds: bad }).pollSeconds).toBe(60);
		}

		for (const bad of [0, -2, 2.5, null]) {
			expect(prWatchConfig({ prPollMaxErrors: bad }).maxErrors).toBe(5);
		}
	});
});
