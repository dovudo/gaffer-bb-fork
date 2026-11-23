import { describe, expect, it } from "vitest";
import { needsYouAsk, outageRetry } from "../ui/needs-you-ask.js";
import { watchdogConfig } from "./settings.js";
import { nudgeComment, nudgeText, parkReason } from "./text.js";
import { StuckKind } from "./types.js";

const HOUR = 3_600_000;

describe("watchdogConfig", () => {
	it("defaults to 4 h of silence and a look every 60 minutes", () => {
		expect(watchdogConfig({})).toEqual({ afterMs: 4 * HOUR, everyMs: HOUR });
	});

	it("reads the plugin settings", () => {
		expect(
			watchdogConfig({ stuckAfterHours: 1.5, stuckCheckMinutes: 15 }),
		).toEqual({ afterMs: 1.5 * HOUR, everyMs: 15 * 60_000 });
	});

	it("falls back to the defaults on a value that would make every task stuck at once", () => {
		for (const value of [0, -2, Number.NaN, null]) {
			expect(
				watchdogConfig({ stuckAfterHours: value, stuckCheckMinutes: value }),
			).toEqual({ afterMs: 4 * HOUR, everyMs: HOUR });
		}
	});
});

describe("the watchdog's words", () => {
	it("asks the builder to go on or say what blocks it, in the builder prompts' language", () => {
		expect(nudgeText(5 * HOUR)).toBe(
			"Gaffer: there has been no progress on this task for 5 h. Continue the work, or write here what is blocking you.",
		);
	});

	it("parks with a reason that is never taken for an outage Gaffer retries by itself", () => {
		for (const kind of Object.values(StuckKind)) {
			const reason = parkReason(kind, "building", "build", 9 * HOUR);

			expect(reason).toMatch(/^Задача зависла: .*\(9 ч\)\. Посмотрите/);
			expect(
				outageRetry(reason, ["rebuild", "aiRetry", "evalRetry"]),
			).toBeNull();
			expect(
				needsYouAsk({ reason, actions: ["rebuild"], conflict: false }).kind,
			).not.toBe("outage");
		}
	});

	it("says in each nudge comment when the task comes to the owner", () => {
		for (const kind of Object.values(StuckKind)) {
			expect(
				nudgeComment(kind, "building", "verify", 4 * HOUR, 4 * HOUR),
			).toMatch(
				/^Gaffer: .*Если через 4 ч ничего не изменится, задача придёт к вам\.$/,
			);
		}
	});
});
