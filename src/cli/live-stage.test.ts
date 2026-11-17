import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { ensureCoreTask } from "../engine/index.js";
import { Stage } from "../store/index.js";

// The store keeps needs_human for a task the engine has moved on to the custom stage ai_review.
const inAiReview = async () => {
	const cli = createTestCli();
	const task = cli.addTask("Reviewed");
	const coreId = await ensureCoreTask(cli.engine, task.id);
	cli.addTask("Waiting");

	cli.store.setStage(task.id, Stage.NeedsHuman);
	cli.fake.enter(coreId, "ai_review");

	const core = cli.fake.tasks.get(coreId);

	if (core) {
		core.data = { ...core.data, reason: "AI review did not run: old stop" };
	}

	return cli;
};

describe("the engine's stage in list, status and show", () => {
	it("lists and filters a task by the engine's stage", async () => {
		const cli = await inAiReview();
		const listed = await cli.run(["list"]);
		const parked = await cli.run(["list", "--stage", "needs_human"]);
		const json = await cli.json(["list"]);

		expect(listed.stdout).toMatch(/ABC-1\s+ai_review/);
		expect(parked.stdout).toBe("No tasks.");
		expect(json.body.tasks[0].stage).toBe("ai_review");
	});

	it("counts tasks by the engine's stage", async () => {
		const cli = await inAiReview();
		const status = await cli.json(["status"]);

		expect(status.body.tasks.ai_review).toBe(1);
		expect(status.body.tasks.needs_human).toBeUndefined();
	});

	it("prints no reason of an earlier stop for a task that is not parked", async () => {
		const cli = await inAiReview();
		const shown = await cli.run(["show", "ABC-1"]);

		expect(shown.stdout).toMatch(/Stage\s+ai_review/);
		expect(shown.stdout).toMatch(/Reason\s+-/);

		const coreId =
			cli.store.getCoreTask(cli.store.getTaskByKey("ABC-1")?.id ?? "")
				?.coreTaskId ?? "";
		cli.fake.enter(coreId, "needs_human");

		expect((await cli.run(["show", "ABC-1"])).stdout).toContain(
			"AI review did not run: old stop",
		);
	});
});
