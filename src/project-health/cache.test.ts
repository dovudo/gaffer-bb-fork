import { describe, expect, it } from "vitest";
import { ttlCache } from "./cache.js";

describe("ttlCache", () => {
	it("loads once per key within the limit and again after it", async () => {
		let clock = 0;
		let loads = 0;
		const cached = ttlCache<number>(1000, () => clock);
		const load = async () => ++loads;

		expect(await cached("a", load)).toBe(1);
		clock = 999;
		expect(await cached("a", load)).toBe(1);
		expect(await cached("b", load)).toBe(2);
		clock = 1000;
		expect(await cached("a", load)).toBe(3);
	});

	it("shares a value that is still loading", async () => {
		let loads = 0;
		const cached = ttlCache<number>(1000, () => 0);
		const load = async () => ++loads;

		const both = await Promise.all([cached("a", load), cached("a", load)]);

		expect(both).toEqual([1, 1]);
	});

	it("does not keep a failed load", async () => {
		let loads = 0;
		const cached = ttlCache<number>(1000, () => 0);
		const load = async () => {
			loads += 1;

			if (loads === 1) {
				throw new Error("down");
			}

			return loads;
		};

		await expect(cached("a", load)).rejects.toThrow("down");
		expect(await cached("a", load)).toBe(2);
	});
});
