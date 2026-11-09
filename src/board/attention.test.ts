import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion, idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import { Stage } from "../store/index.js";
import { boardHandlers } from "./handlers.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const flow = (name: string): unknown =>
	JSON.parse(
		readFileSync(
			new URL(`../../flows-proposed/${name}`, import.meta.url),
			"utf8",
		),
	);

const setup = (name: string) => {
	current = createVersionedEngine();
	addVersion(current, flow(name));

	return {
		test: current,
		handlers: boardHandlers(versionedBoard(current).ports),
	};
};

describe("attention under the task's own pin (ADR 0048)", () => {
	it("counts an ops task waiting in check with the reviews, and a working one not at all", async () => {
		const { test, handlers } = setup("ops.v2.flow.json");

		await idleTaskIn(test, "check", "waits");
		await idleTaskIn(test, "check", "waits too");
		await idleTaskIn(test, "working", "busy");

		expect(await handlers.attention()).toEqual({
			needsHuman: 0,
			review: 2,
			prOpen: 0,
			planReview: 0,
		});
	});

	it("counts a plan waiting for its verdict apart from the reviews", async () => {
		const { test, handlers } = setup("claude-sol.v5.flow.json");

		await idleTaskIn(test, "plan_review", "plan");
		await idleTaskIn(test, "pr_open", "pr");
		// The stored stage follows the core's built-in stages on the projection pass.
		const reviewing = await idleTaskIn(test, "review", "review");

		test.store.setStage(reviewing.task.id, Stage.Review);
		await idleTaskIn(test, "planning", "planner at work");

		expect(await handlers.attention()).toMatchObject({
			review: 1,
			prOpen: 1,
			planReview: 1,
		});
	});

	it("marks the rows of the stages that call for a person, whatever their names", async () => {
		const { test, handlers } = setup("ops.v2.flow.json");

		await idleTaskIn(test, "check", "waits");
		await idleTaskIn(test, "working", "busy");
		await idleTaskIn(test, "needs_human", "stuck");

		const rows = await handlers.board({ trackerId: test.project.id });

		expect(rows.map((row) => [row.stage, row.attention]).sort()).toEqual([
			["check", true],
			["needs_human", true],
			["working", false],
		]);
	});
});
