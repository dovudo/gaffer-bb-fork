import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { needsHuman } from "./shared.js";
import { stopThenEffect } from "./simple.js";

const marked = {
	taskId: "t1",
	reason: "old",
	budgetStage: "building",
	effectError: { effect: "gate", message: "boom" },
};

describe("needsHuman", () => {
	it("parks for the new reason and forgets the earlier budget stop and failed-effect mark", () => {
		const result = needsHuman("verify failed");

		expect(result.goto).toBe("needs_human");
		expect(result.data?.(marked)).toEqual({
			taskId: "t1",
			reason: "verify failed",
		});
	});
});

describe("stopThen into needs_human (the hand-over exit)", () => {
	it("stops the threads and parks the task with a reason a person reads", async () => {
		const stopTaskThreads = vi.fn(async () => {});
		const ports = fakePorts({ threads: { stopTaskThreads } });
		const result = await stopThenEffect(ports, { stage: "needs_human" }).run(
			fakeContext({ taskId: "t1" }),
		);

		expect(stopTaskThreads).toHaveBeenCalledWith("t1");
		expect(result.goto).toBe("needs_human");
		expect(result.data?.({ taskId: "t1" })).toEqual({
			taskId: "t1",
			reason: "Handed to a person manually: agents stopped",
		});
	});

	it("goes to any other stage and only remembers the person's stop (ADR 0059)", async () => {
		const result = await stopThenEffect(fakePorts(), { stage: "todo" }).run(
			fakeContext({ taskId: "t1" }),
		);

		expect(result.goto).toBe("todo");
		expect(result.data?.({ taskId: "t1" })).toEqual({
			taskId: "t1",
			held: true,
		});
	});
});
