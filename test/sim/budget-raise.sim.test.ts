import { afterEach, describe, expect, it } from "vitest";
import { createE2e } from "./e2e-world.js";

// The way out of a budget stop (ADR 0070) over the whole engine with claude-sol.v10: "Rebuild with context"
// is refused instead of stopping again at once (OC-7), "Raise the budget and continue" raises the task's own
// limit and the builder goes on.
const V10 = new URL(
	"../../flows-proposed/claude-sol.v10.flow.json",
	import.meta.url,
);

let w: ReturnType<typeof createE2e> | undefined;

afterEach(() => w?.cleanup());

describe("raise the budget and continue", () => {
	it("refuses the rebuild of a budget stop, raises the budget, and the next turn is not stopped", async () => {
		const x = createE2e({ flow: V10, settings: { tokenBudget: 5000 } });
		w = x;
		await x.pass();
		x.task("Add sum");
		await x.act("ABC-1", "plan");
		await x.act("ABC-1", "start");
		await x.agentActive("ABC-1");
		await x.agentIdle("ABC-1", 6000);

		expect(x.stageOf("ABC-1")).toBe("needs_human");
		expect(x.dataOf("ABC-1")).toMatchObject({ budgetStage: "building" });

		const rebuilt = await x.act("ABC-1", "rebuild");

		expect(rebuilt.ok).toBe(false);
		expect(rebuilt.ok ? "" : rebuilt.error).toContain(
			'Use "Raise the budget and continue"',
		);
		expect(x.stageOf("ABC-1")).toBe("needs_human");

		expect((await x.act("ABC-1", "raiseBudget")).ok).toBe(true);
		expect(x.stageOf("ABC-1")).toBe("building");
		expect(x.dataOf("ABC-1")).toMatchObject({ tokenLimit: 9000 });
		expect(x.dataOf("ABC-1").budgetStage ?? null).toBeNull();
		expect(x.systemOf("ABC-1")).toContain(
			"Gaffer: raised this task's token budget to 9000 tokens (it used 6000 of 5000); rebuilding",
		);

		// The new round's thread counts on top of the 6000 already used: 2000 more stays under 9000.
		x.agentCommit("ABC-1");
		await x.agentIdle("ABC-1", 2000);
		expect(x.dataOf("ABC-1").reason ?? "").not.toMatch(/Token budget/);
		expect(x.stageOf("ABC-1")).not.toBe("needs_human");
	});
});
