import { describe, expect, it } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { type BoardData, StageName } from "../flow/index.js";
import { gotoEffect, stopThenEffect } from "./simple.js";

const base: BoardData = { taskId: "t1", reason: "kept" };

const stopped = async (stage: StageName, data: BoardData = base) =>
	stopThenEffect(fakeAgentPorts().ports, { stage }).run(fakeContext(data));

const moved = async (stage: StageName, data: BoardData) =>
	gotoEffect(fakeAgentPorts().ports, { stage }).run(fakeContext(data));

// A person's stop is remembered so the queue leaves the task alone (ADR 0059).
describe("held", () => {
	it("a stop back to the queue marks the task held and keeps the rest", async () => {
		const result = await stopped(StageName.Todo);

		expect(result.goto).toBe(StageName.Todo);
		expect(result.data?.(base)).toEqual({ ...base, held: true });
	});

	it("a stop to the backlog marks it too (a later move forgets it)", async () => {
		const result = await stopped(StageName.Backlog);

		expect(result.data?.(base)).toEqual({ ...base, held: true });
	});

	it("handing the task to a person does not mark it", async () => {
		const result = await stopped(StageName.NeedsHuman);

		expect(result.data?.(base)).not.toHaveProperty("held");
	});

	it("a move (Start, plan, reopen) forgets that a person stopped the task", async () => {
		const data = { ...base, held: true };
		const result = await moved(StageName.Claiming, data);

		expect(result.goto).toBe(StageName.Claiming);
		expect(result.data?.(data)).toEqual(base);
	});

	it("a move forgets that the queue gave up on the task", async () => {
		const data = { ...base, queueError: "core is down" };
		const result = await moved(StageName.Todo, data);

		expect(result.data?.(data)).toEqual(base);
	});

	it("a move of a task with neither flag changes no data", async () => {
		const result = await moved(StageName.Claiming, base);

		expect(result).toEqual({ goto: StageName.Claiming });
	});
});
