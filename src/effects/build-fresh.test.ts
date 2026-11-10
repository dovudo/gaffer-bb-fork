import { describe, expect, it } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { draftOf } from "../contract/fixtures.js";
import { addContract } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import { buildEffect } from "./build.js";
import { buildParams } from "./params.js";

const dataOf = (taskId: string, extra: Partial<BoardData> = {}): BoardData => ({
	taskId,
	worktreePath: "/work/abc-1",
	branch: "abc-1",
	...extra,
});

const build = (
	setup: ReturnType<typeof fakeAgentPorts>,
	params: Record<string, unknown>,
	extra: Partial<BoardData> = {},
) =>
	buildEffect(
		setup.ports,
		buildParams.parse({ finished: "verifying", ...params }),
	).run(fakeContext(dataOf(setup.task.id, extra)));

describe("build with fresh: true", () => {
	it("is off by default: the live thread is steered, nothing new is spawned", async () => {
		const setup = fakeAgentPorts();

		await build(setup, {});
		await build(setup, {}, { threadId: "thread-1", reason: "tests failed" });

		expect(setup.spawned).toHaveLength(1);
		expect(setup.sent).toHaveLength(1);
	});

	it("starts a new thread every round, even with a live one, and stops the old one", async () => {
		const setup = fakeAgentPorts();
		const first = await build(setup, { fresh: true });
		const second = await build(
			setup,
			{ fresh: true },
			{ threadId: "thread-1", evalRound: 1, evalNext: "make c2 pass" },
		);

		expect(setup.spawned).toHaveLength(2);
		expect(setup.sent).toHaveLength(0);
		expect(setup.stopped).toEqual(["thread-1"]);
		expect(first.data?.({ taskId: "t" }).threadId).toBe("thread-1");
		expect(second.data?.({ taskId: "t" }).threadId).toBe("thread-2");
		expect(setup.store.listTaskThreads(setup.task.id)).toHaveLength(2);
	});

	it("seeds the new thread from the contract: the anchor opens it, then the evaluator's instructions", async () => {
		const setup = fakeAgentPorts();

		addContract(setup.store, setup.task.id, draftOf());
		await build(
			setup,
			{ fresh: true },
			{ threadId: "thread-0", evalRound: 1, evalNext: "Make c2 render (c2)." },
		);

		const prompt = setup.spawned[0]?.prompt ?? "";
		const order = [
			"# ABC-1 · Add sum",
			"## Definition of done",
			"### Goal (fixed: do not redefine it)",
			"## Rounds",
			"## This round",
			"Make c2 render (c2).",
			"## Description",
		].map((part) => prompt.indexOf(part));

		expect(order.every((index) => index >= 0)).toBe(true);
		expect(order).toEqual([...order].sort((left, right) => left - right));
		expect(prompt).toContain("This is round 2.");
		expect(prompt).toContain("first read PROGRESS.md and DECISIONS.md");
	});

	it("a task without a contract still gets a new thread, with no anchor", async () => {
		const setup = fakeAgentPorts();

		await build(setup, { fresh: true });

		expect(setup.spawned[0]?.prompt).not.toContain("Definition of done");
		expect(setup.spawned[0]?.prompt).toContain("## This round");
	});
});
