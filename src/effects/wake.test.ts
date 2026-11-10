import { describe, expect, it } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakePorts } from "../../test/fakes/ports.js";
import type { BoardData } from "../flow/index.js";
import { wakeEffect } from "./wake.js";

const data = (change: Partial<BoardData> = {}): BoardData => ({
	taskId: "task-1",
	waitUntil: "2026-03-10T13:00:00Z",
	waitFor: "ok is in ready.txt",
	waitCount: 2,
	evalRound: 1,
	evalNext: "old",
	reason: "stale",
	...change,
});

const run = async (change: Partial<BoardData> = {}) => {
	const comments: string[] = [];
	const ports = fakePorts({
		comment: (_task: string, body: string) => {
			comments.push(body);
		},
	});
	const context = fakeContext(data(change));
	const result = await wakeEffect(ports, { stage: "working" }).run(context);

	return {
		result,
		after: result.data?.(context.task.data),
		comments,
		context,
	};
};

describe("the wake effect", () => {
	it("goes to the build stage and tells the builder what to check", async () => {
		const { result, after } = await run();

		expect(result.goto).toBe("working");
		expect(after?.evalNext).toBe(
			"The wait is over: check ok is in ready.txt, update PROGRESS.md.",
		);
	});

	it("clears the wait but keeps the count and the rounds", async () => {
		const { after } = await run();

		expect(after).not.toHaveProperty("waitUntil");
		expect(after).not.toHaveProperty("waitFor");
		expect(after).toMatchObject({ waitCount: 2, evalRound: 1, reason: null });
	});

	it("says what it woke for", async () => {
		const { comments } = await run();

		expect(comments).toEqual([
			"Gaffer: the wait is over (ok is in ready.txt): the agent checks again in a new round",
		]);
	});

	it("writes the comment once when the effect is replayed after a crash", async () => {
		const comments: string[] = [];
		const effect = wakeEffect(
			fakePorts({
				comment: (_task: string, body: string) => {
					comments.push(body);
				},
			}),
			{ stage: "working" },
		);
		const context = fakeContext(data());

		await effect.run(context);
		await effect.run(context.rerun());

		expect(comments).toHaveLength(1);
	});

	it("still wakes a task whose wait data is gone", async () => {
		const { result, after } = await run({ waitFor: null, waitUntil: null });

		expect(result.goto).toBe("working");
		expect(after?.evalNext).toBe(
			"The wait is over: check the criteria still open, update PROGRESS.md.",
		);
	});
});
