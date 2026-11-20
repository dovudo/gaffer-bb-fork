import { describe, expect, it } from "vitest";
import { HealthState } from "../project-health/state.js";
import { Priority } from "../store/types.js";
import { decide } from "./decide.js";
import { GOAL_OVER } from "./text.js";
import type { Entry } from "./types.js";

let counter = 0;
const entry = (over: Partial<Entry> = {}): Entry => {
	counter += 1;

	return {
		taskId: `t${counter}`,
		key: `ABC-${counter}`,
		number: counter,
		projectId: "p1",
		prefix: "ABC",
		priority: Priority.None,
		since: counter,
		blockedBy: [],
		goalId: null,
		touches: null,
		sameFiles: null,
		held: false,
		goalOver: false,
		failed: null,
		archived: false,
		configured: true,
		health: HealthState.Ok,
		maxRunning: 2,
		...over,
	};
};

const load = (running: Record<string, number> = {}, maxTotal = 4) => ({
	byProject: new Map(Object.entries(running)),
	maxTotal,
});

const run = (entries: Entry[], l = load()) => {
	const verdicts = decide(entries, l);

	return entries.map((one) => verdicts.get(one.taskId));
};

describe("decide", () => {
	it("starts a ready task on the next pass, at place 1", () => {
		expect(run([entry()])).toEqual([
			{ position: 1, reason: "starts on the next pass", start: true },
		]);
	});

	it("orders by priority, then arrival, then number", () => {
		const late = entry({ since: 50 });
		const early = entry({ since: 10 });
		const urgent = entry({ since: 90, priority: Priority.Urgent });
		const low = entry({ since: 1, priority: Priority.Low });
		const high = entry({ since: 80, priority: Priority.High });
		const verdicts = decide([late, early, urgent, low, high], load({}, 99));
		const places = [urgent, high, low, early, late].map(
			(one) => verdicts.get(one.taskId)?.position,
		);

		expect(places).toEqual([1, 2, 3, 4, 5]);
	});

	it("holds the third task of a project at max running 2", () => {
		const [a, b, c] = [entry(), entry(), entry()];

		expect(run([a, b, c])).toEqual([
			{ position: 1, reason: "starts on the next pass", start: true },
			{ position: 2, reason: "starts on the next pass", start: true },
			{
				position: 3,
				reason: "waits for a free slot (2 of 2 running in ABC)",
				start: false,
			},
		]);
	});

	it("counts the project's running tasks", () => {
		expect(run([entry()], load({ p1: 2 }))[0]).toMatchObject({
			reason: "waits for a free slot (2 of 2 running in ABC)",
			start: false,
		});
	});

	it("applies the global limit across projects", () => {
		const one = entry({ projectId: "p1" });
		const two = entry({ projectId: "p2", prefix: "XYZ" });

		expect(run([one, two], load({ p1: 1, p2: 1 }, 3))).toEqual([
			{ position: 1, reason: "starts on the next pass", start: true },
			{
				position: 1,
				reason: "waits for a free slot (3 of 3 running in total)",
				start: false,
			},
		]);
	});

	it("explains each way a task cannot start", () => {
		const reasons = [
			entry({ archived: true }),
			entry({ configured: false }),
			entry({ health: HealthState.BbMissing }),
			entry({ maxRunning: 0 }),
			entry({ blockedBy: ["ABC-9", "ABC-10"] }),
		].map((one) => run([one])[0]);

		expect(reasons.map((verdict) => verdict?.reason)).toEqual([
			"project archived",
			"project not set up",
			"bb project missing",
			"auto-start is off (max running 0)",
			"waits for ABC-9, ABC-10",
		]);
		expect(reasons.some((verdict) => verdict?.start)).toBe(false);
	});

	it("keeps every queue manual with a global limit of 0", () => {
		expect(run([entry()], load({}, 0))[0]).toEqual({
			position: 1,
			reason: "auto-start is off (max running 0)",
			start: false,
		});
	});

	it("starts an unknown or unreadable health like a healthy one", () => {
		expect(run([entry({ health: undefined })])[0]?.start).toBe(true);
		expect(run([entry({ health: HealthState.Unknown })])[0]?.start).toBe(true);
	});

	it("gives a held or failed task no place and no start, and the others move up", () => {
		const held = entry({ held: true, priority: Priority.Urgent });
		const failed = entry({ failed: "no workdir" });
		const next = entry();
		const verdicts = decide([held, failed, next], load());

		expect(verdicts.get(held.taskId)).toEqual({
			position: null,
			reason: "stopped by you: press Start to run it",
			start: false,
		});
		expect(verdicts.get(failed.taskId)).toMatchObject({
			position: 1,
			start: false,
		});
		expect(verdicts.get(failed.taskId)?.reason).toContain("no workdir");
		expect(verdicts.get(next.taskId)).toMatchObject({
			position: 2,
			start: true,
		});
	});

	it("lets a blocked task keep its place while the next one starts", () => {
		const blocked = entry({ blockedBy: ["ABC-9"], priority: Priority.High });
		const ready = entry();
		const verdicts = decide([blocked, ready], load());

		expect(verdicts.get(blocked.taskId)?.start).toBe(false);
		expect(verdicts.get(ready.taskId)?.start).toBe(true);
	});

	it("does not start a task whose goal used up its token budget (ADR 0076)", () => {
		const held = entry({ goalOver: true });
		const verdicts = decide([held], load());

		expect(verdicts.get(held.taskId)).toEqual({
			position: 1,
			reason: GOAL_OVER,
			start: false,
		});
	});

	it("holds a task while a running task of its goal changes the same files (ADR 0078)", () => {
		const held = entry({ goalId: "g", touches: ["src/a"], sameFiles: "TP-6" });

		expect(run([held])).toEqual([
			{
				position: 1,
				reason: "ждёт TP-6: меняют одни и те же файлы",
				start: false,
			},
		]);
	});

	it("starts only one of two queued tasks of a goal with overlapping areas; others run side by side", () => {
		const first = entry({
			key: "TP-6",
			goalId: "g",
			touches: ["scripts/"],
			maxRunning: 9,
		});
		const second = entry({
			goalId: "g",
			touches: ["scripts/run.ts"],
			maxRunning: 9,
		});
		const unknown = entry({ goalId: "g", touches: null, maxRunning: 9 });
		const otherGoal = entry({
			goalId: "h",
			touches: ["scripts/"],
			maxRunning: 9,
		});

		expect(
			run([first, second, unknown, otherGoal], load({}, 9)).map(
				(verdict) => verdict?.reason,
			),
		).toEqual([
			"starts on the next pass",
			"ждёт TP-6: меняют одни и те же файлы",
			"starts on the next pass",
			"starts on the next pass",
		]);
	});
});
