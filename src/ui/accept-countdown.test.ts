import { describe, expect, it } from "vitest";
import { countdown, type Every } from "./accept-countdown.js";

// A timer the test drives: `tick()` is one second.
const manual = () => {
	let tick: () => void = () => undefined;
	let stopped = false;
	const every: Every = (next) => {
		tick = next;

		return () => {
			stopped = true;
		};
	};

	return { every, tick: () => tick(), stopped: () => stopped };
};

describe("the pause before «Принять все рекомендации» runs (ADR 0090)", () => {
	it("counts five seconds down, then runs once", () => {
		const timer = manual();
		const left: number[] = [];
		let ran = 0;

		countdown(
			5,
			(seconds) => left.push(seconds),
			() => ran++,
			timer.every,
		);

		for (let second = 0; second < 7; second++) {
			timer.tick();
		}

		expect(left).toEqual([5, 4, 3, 2, 1]);
		expect(ran).toBe(1);
		expect(timer.stopped()).toBe(true);
	});

	it("runs nothing once cancelled", () => {
		const timer = manual();
		let ran = 0;
		const stop = countdown(
			5,
			() => undefined,
			() => ran++,
			timer.every,
		);

		timer.tick();
		timer.tick();
		stop();

		for (let second = 0; second < 5; second++) {
			timer.tick();
		}

		expect(ran).toBe(0);
		expect(timer.stopped()).toBe(true);
	});
});
