import { describe, expect, it } from "vitest";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import { notifyEffect } from "./notify.js";
import { gotoEffect } from "./simple.js";

describe("notify", () => {
	it("says the body once, then goes to the stage", async () => {
		const ports = fakePorts();
		const effect = notifyEffect(ports, {
			body: "marked merged by hand",
			stage: StageName.Done,
		});

		const result = await characterize(effect, RICH_BASE);

		expect(result.steps).toEqual(["note: marked merged by hand"]);
		expect(result.goto).toBe(StageName.Done);
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			"Gaffer: marked merged by hand",
		);
	});

	it("stays in the stage without one", async () => {
		const ports = fakePorts();
		const effect = notifyEffect(ports, { body: "heads up" });

		const result = await characterize(effect, RICH_BASE);

		expect(result.steps).toEqual(["note: heads up"]);
		expect(result.goto).toBeUndefined();
		expect(result.data).toBeUndefined();
	});
});

describe("goto", () => {
	it("goes to the stage", async () => {
		const effect = gotoEffect(fakePorts(), { stage: StageName.Merging });

		expect((await characterize(effect, RICH_BASE)).goto).toBe(
			StageName.Merging,
		);
	});
});
