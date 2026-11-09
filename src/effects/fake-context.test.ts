import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";

// The fake context is as strict as the core's step: a name once per run, results through JSON.
describe("fakeContext", () => {
	it("rejects a step name used twice in one run, like the core", async () => {
		const context = fakeContext({ taskId: "t1" });

		await context.step("settings", async () => 1);

		await expect(context.step("settings", async () => 2)).rejects.toThrow(
			'step name "settings" used twice in one effect',
		);
	});

	it("keeps a step's result across runs of the same launch, running its work once", async () => {
		const work = vi.fn(async () => ({ sha: "abc" }));
		const first = fakeContext({ taskId: "t1" });

		await first.step("head", work);
		const second = first.rerun();

		expect(await second.step("head", work)).toEqual({ sha: "abc" });
		expect(work).toHaveBeenCalledTimes(1);
		await expect(second.step("head", work)).rejects.toThrow("used twice");
	});

	it("does not share results between contexts that are not reruns", async () => {
		const work = vi.fn(async () => 1);

		await fakeContext({ taskId: "t1" }).step("head", work);
		await fakeContext({ taskId: "t1" }).step("head", work);

		expect(work).toHaveBeenCalledTimes(2);
	});

	it("passes a result through JSON: a Map and a Date do not survive, undefined stays", async () => {
		const context = fakeContext({ taskId: "t1" });
		const seen = await context.step("shape", async () => ({
			map: new Map([["a", 1]]),
			date: new Date(0),
			gone: undefined,
			kept: 1,
		}));

		expect(seen).toEqual({
			map: {},
			date: "1970-01-01T00:00:00.000Z",
			kept: 1,
		});
		expect(
			await context.step("nothing", async () => undefined),
		).toBeUndefined();
	});
});
