import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { MIN_READ_MS, reviewReader } from "./reader.js";

describe("the review reader", () => {
	it("reads at most once a minute and says which answer is new", async () => {
		let now = 1000;
		let reads = 0;
		const reader = reviewReader(
			{
				review: async () => {
					reads += 1;

					return { ok: true, value: recordedReview() };
				},
			},
			() => now,
		);

		expect((await reader.read()).fresh).toBe(true);
		now += MIN_READ_MS - 1;
		expect(await reader.read()).toMatchObject({ fresh: false, readAt: 1000 });
		now += 1;
		const [first, second] = await Promise.all([reader.read(), reader.read()]);

		expect([first.fresh, second.fresh]).toEqual([true, false]);
		expect(reads).toBe(2);

		reader.put({ ok: true, value: recordedReview() }, now + 5);
		expect(await reader.read()).toMatchObject({
			fresh: false,
			readAt: now + 5,
		});
		expect(reads).toBe(2);
	});
});
