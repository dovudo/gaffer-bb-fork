import { describe, expect, it } from "vitest";
import type { Route } from "./decide.js";
import { limitedWait, MAX_WAITS, PAST_WAIT_MS } from "./wait.js";

const NOW = Date.parse("2026-03-10T12:00:00Z");
const HOUR = 3_600_000;
const wait = (until: string): Route => ({
	to: "wait",
	until,
	waitFor: "ok is in ready.txt",
});
const input = (change: Partial<Parameters<typeof limitedWait>[1]> = {}) => ({
	count: 0,
	now: NOW,
	maxHours: 24,
	...change,
});

describe("limitedWait", () => {
	it("keeps a wait that is in the future and inside the limit", () => {
		const route = wait("2026-03-10T15:00:00Z");

		expect(limitedWait(route, input())).toEqual({ route, note: null });
	});

	it("leaves every other route alone, even with the count used up", () => {
		const route: Route = { to: "done", human: false };

		expect(limitedWait(route, input({ count: MAX_WAITS }))).toEqual({
			route,
			note: null,
		});
	});

	it("turns a time in the past into now plus one minute, with a note", () => {
		const { route, note } = limitedWait(wait("2026-03-10T11:00:00Z"), input());

		expect(route).toMatchObject({
			to: "wait",
			until: new Date(NOW + PAST_WAIT_MS).toISOString(),
			waitFor: "ok is in ready.txt",
		});
		expect(note).toContain("is not in the future");
		expect(note).toContain("2026-03-10T11:00:00Z");
	});

	it("treats exactly now as the past", () => {
		expect(
			limitedWait(wait("2026-03-10T12:00:00Z"), input()).route,
		).toMatchObject({ until: "2026-03-10T12:01:00.000Z" });
	});

	it("treats an unreadable time as the past", () => {
		expect(limitedWait(wait("tomorrow"), input()).route).toMatchObject({
			until: "2026-03-10T12:01:00.000Z",
		});
	});

	it("cuts a time beyond the project's limit to the limit, with a note", () => {
		const { route, note } = limitedWait(
			wait("2026-03-10T20:00:00Z"),
			input({ maxHours: 6 }),
		);

		expect(route).toMatchObject({
			until: new Date(NOW + 6 * HOUR).toISOString(),
		});
		expect(note).toContain("beyond the limit of 6 hours");
	});

	it("keeps a time exactly at the limit", () => {
		const route = wait(new Date(NOW + 6 * HOUR).toISOString());

		expect(limitedWait(route, input({ maxHours: 6 }))).toEqual({
			route,
			note: null,
		});
	});

	it("allows the fifth wait and sends the sixth to a person", () => {
		const route = wait("2026-03-10T15:00:00Z");

		expect(limitedWait(route, input({ count: MAX_WAITS - 1 })).route).toBe(
			route,
		);

		const sixth = limitedWait(route, input({ count: MAX_WAITS }));

		expect(sixth.route).toMatchObject({ to: "human" });
		expect(JSON.stringify(sixth.route)).toContain("Waited 5 times");
		expect(JSON.stringify(sixth.route)).toContain("ok is in ready.txt");
	});
});
