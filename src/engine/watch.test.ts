import { describe, expect, it, vi } from "vitest";
import { createTestEngine } from "../../test/fakes/engine.js";
import { watchEngine } from "./watch.js";

describe("watchEngine", () => {
	it("waits for the core, publishes the engine, runs passes, and clears it on abort", async () => {
		const { engine, fake, addTask } = createTestEngine();
		addTask("One");
		let ready = false;
		const seen: (typeof engine | null)[] = [];
		const controller = new AbortController();
		const running = watchEngine(
			{
				isReady: () => ready,
				build: async () => engine,
				onEngine: (next) => seen.push(next),
				onError: () => {},
				intervalMs: 5,
			},
			controller.signal,
		);

		expect(seen).toEqual([]);
		ready = true;
		await vi.waitFor(() => expect(fake.tasks.size).toBe(1));
		controller.abort();
		await running;

		expect(seen).toEqual([engine, null]);
	});

	it("reports a failing build and tries again", async () => {
		const { engine } = createTestEngine();
		const onError = vi.fn();
		const controller = new AbortController();
		let attempts = 0;
		const running = watchEngine(
			{
				isReady: () => true,
				build: async () => {
					attempts += 1;

					if (attempts === 1) {
						throw new Error("boom");
					}

					return engine;
				},
				onEngine: vi.fn(),
				onError,
				intervalMs: 5,
			},
			controller.signal,
		);

		await vi.waitFor(() => expect(attempts).toBe(2));
		controller.abort();
		await running;

		expect(onError).toHaveBeenCalledTimes(1);
	});
});
