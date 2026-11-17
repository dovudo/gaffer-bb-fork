import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_CONFLICT_RESOLVES } from "../../src/engine/conflict.js";
import { V5 } from "./e2e-world.js";
import { type QueueWorld, queueWorld } from "./queue-world.js";

// A merge that stops on a conflict goes back to the builder by itself, twice per task (ADR 0066), over the
// whole engine with the git flow; the third conflict waits for a person as before.
vi.setConfig({ testTimeout: 60_000 });

let current: QueueWorld | undefined;

afterEach(() => current?.w.cleanup());

// The merge effect parks the task like this when the rebase conflicts.
const conflictIn = async (x: QueueWorld, key: string, files: string) => {
	x.w.v.fake.enter(x.w.coreOf(key).id, "needs_human");
	x.w.coreOf(key).data.reason = `merge conflict in: ${files}`;
	await x.w.settle();
};

// Everything the builder was told: the prompts it was started with and the messages sent to it.
const toBuilder = (x: QueueWorld) =>
	[
		...x.w.fake.spawned.map((input) => input.prompt),
		...x.w.fake.sent.map((item) => item.text),
	].join("\n");

const resolves = (x: QueueWorld, key: string) =>
	x.w.systemOf(key).filter((body) => body.includes("resolve it by itself"));

describe("a merge conflict", () => {
	it("is sent to the builder with the conflict as context, at most twice, then waits for a person", async () => {
		current = await queueWorld({ flow: V5 });
		const x = current;
		const key = x.task("a");

		await x.drag(key);
		expect(x.w.stageOf(key)).toBe("building");

		await conflictIn(x, key, "src/a.ts, package.json");

		expect(x.w.stageOf(key)).toBe("building");
		expect(toBuilder(x)).toContain(
			"rebuild with context: merge conflict in: src/a.ts, package.json",
		);
		expect(resolves(x, key)).toEqual([
			"Gaffer: the merge stopped on a conflict in src/a.ts, package.json; sent the agent to resolve it by itself (1 of 2).",
		]);

		await conflictIn(x, key, "src/b.ts");
		expect(x.w.stageOf(key)).toBe("building");
		expect(resolves(x, key)).toHaveLength(MAX_CONFLICT_RESOLVES);

		await conflictIn(x, key, "src/c.ts");
		expect(x.w.stageOf(key)).toBe("needs_human");
		expect(x.w.dataOf(key).reason).toBe("merge conflict in: src/c.ts");
		expect(resolves(x, key)).toHaveLength(MAX_CONFLICT_RESOLVES);
	});

	it("leaves any other stop alone", async () => {
		current = await queueWorld({ flow: V5 });
		const x = current;
		const key = x.task("a");

		await x.drag(key);
		x.w.v.fake.enter(x.w.coreOf(key).id, "needs_human");
		x.w.coreOf(key).data.reason = "verify failed after rebase (tests)";
		await x.w.settle();

		expect(x.w.stageOf(key)).toBe("needs_human");
		expect(resolves(x, key)).toEqual([]);
	});
});
