import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { noopPorts, type Ports } from "../effects/index.js";
import { EffectName, StageName } from "../flow/index.js";
import { effectsOf, KANBAN } from "./index.js";

const lookup = (ports: Ports) => effectsOf(ports, KANBAN);

const run = async (ports: Ports, name: EffectName) => {
	const result = await lookup(ports)[name]?.run(
		fakeContext({ taskId: "task-1" }),
	);

	return { goto: result?.goto, data: result?.data?.({ taskId: "task-1" }) };
};

describe("KANBAN", () => {
	it.each([
		[EffectName.Plan, StageName.Todo],
		[EffectName.Start, StageName.Claiming],
		[EffectName.Reopen, StageName.Todo],
		[EffectName.Built, StageName.Verifying],
		[EffectName.Stop, StageName.Todo],
		[EffectName.Backlog, StageName.Backlog],
		[EffectName.Cancel, StageName.Canceled],
	])("%s goes to %s", async (name, stage) => {
		expect((await run(noopPorts, name)).goto).toBe(stage);
	});
});

describe("stopping effects", () => {
	it("stop the task's threads before moving", async () => {
		const stopTaskThreads = vi.fn(async () => {});
		const ports: Ports = { ...noopPorts, threads: { stopTaskThreads } };

		await run(ports, EffectName.Cancel);

		expect(stopTaskThreads).toHaveBeenCalledWith("task-1");
	});
});
