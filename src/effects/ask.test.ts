import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { fakeContext } from "../../test/fakes/context.js";
import { StageName } from "../flow/index.js";
import { askEffect, DEFAULT_QUESTION } from "./ask.js";
import { noopPorts } from "./noop-ports.js";

// The effect's patch applied to RICH_BASE with data.question set in the latest data.
const patched = async (question: string | null) => {
	const effect = askEffect(noopPorts);
	const characterized = await characterize(effect, RICH_BASE);
	const result = await effect.run(fakeContext(RICH_BASE));

	return { characterized, data: result.data?.({ ...RICH_BASE, question }) };
};

describe("ask", () => {
	it("parks the task, without a step", async () => {
		const { characterized } = await patched("Where is the API key?");

		expect(characterized.goto).toBe(StageName.NeedsHuman);
		expect(characterized.steps).toEqual([]);
	});

	it("uses the question written to the latest data as the reason and consumes it", async () => {
		expect((await patched("Where is the API key?")).data).toMatchObject({
			reason: "Where is the API key?",
			question: null,
			threadId: "old-thread",
		});
	});

	it("falls back to a plain reason when the question is missing or blank", async () => {
		expect((await patched(null)).data?.reason).toBe(DEFAULT_QUESTION);
		expect((await patched("  ")).data?.reason).toBe(DEFAULT_QUESTION);
	});
});
