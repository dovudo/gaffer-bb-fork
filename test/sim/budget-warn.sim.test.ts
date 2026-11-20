import { afterEach, describe, expect, it } from "vitest";
import { StageName } from "../../src/flow/index.js";
import { createWorld, type World } from "./review-world.js";

let current: World | undefined;

afterEach(() => current?.reset());

const warnings = (w: World) =>
	w.store
		.listComments(w.task.id)
		.filter((line) => line.body.startsWith("Израсходовано 80% бюджета"))
		.map((line) => line.body);

describe("the warning at 80% of a task's budget (ADR 0076)", () => {
	it("is one system comment per limit, with no stop", async () => {
		const w = await createWorld({ budget: 1000 });
		current = w;
		w.core.effectName = "build";
		await w.settle();
		const builder = w.core.data.threadId ?? "";

		await w.turn(builder, 700);
		expect(warnings(w)).toEqual([]);

		await w.turn(builder, 850);
		await w.turn(builder, 900);

		expect(warnings(w)).toEqual(["Израсходовано 80% бюджета: 850 из 1k"]);
		// No stop: the turn completes the stage as usual (the 100% stop is covered in review.sim.test.ts).
		expect(w.sync().effect).not.toBe("overBudget");
		expect(w.sync().stage).not.toBe(StageName.NeedsHuman);
	});
});
