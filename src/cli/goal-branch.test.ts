import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";

describe("bb gaffer-bb goal-branch", () => {
	it("shows, adopts and refuses a goal's branch", async () => {
		const cli = createTestCli();
		const goal = cli.addTask("TRA-641: Mail context");
		const plain = cli.addTask("plain");

		cli.store.savePlanData(goal.id, "{}");

		expect((await cli.run(["goal-branch", goal.key])).stdout).toContain(
			"no branch of its own",
		);

		const set = await cli.json([
			"goal-branch",
			goal.key,
			"--branch",
			"claude/tra-641-mail-context",
		]);

		expect(set.body).toEqual({
			key: goal.key,
			branch: "claude/tra-641-mail-context",
			ownerSet: true,
		});
		expect(cli.changes).toHaveLength(1);
		expect((await cli.run(["goal-branch", goal.key])).stdout).toContain(
			"claude/tra-641-mail-context (set by you)",
		);

		expect(
			(await cli.json(["goal-branch", plain.key, "--branch", "x"])).body,
		).toMatchObject({
			error: {
				code: "goal_branch_refused",
				message: `${plain.key} is not a goal`,
			},
		});
		expect(
			(await cli.json(["goal-branch", goal.key, "--branch", "bad name"])).body,
		).toMatchObject({
			error: { code: "goal_branch_refused" },
		});
	});
});
