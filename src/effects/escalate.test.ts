import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { StageName } from "../flow/index.js";
import { escalateEffect } from "./escalate.js";
import { noopPorts } from "./noop-ports.js";

describe("escalate", () => {
	it("parks the task for a person with the reason, without a step", async () => {
		const effect = escalateEffect(noopPorts, { reason: "needs a decision" });

		const result = await characterize(effect, RICH_BASE);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toBe("needs a decision");
		expect(result.steps).toEqual([]);
	});
});
