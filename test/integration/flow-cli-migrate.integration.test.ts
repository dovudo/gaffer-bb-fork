import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { applySnapshot, settleDisplaced } from "../fakes/flow-cli-steps.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { idleTaskIn, liveCore } from "../fakes/versioned-tasks.js";
import { securityReviewEdit } from "../fixtures/security-review.js";

const fresh = versionedClis();

describe("flow migrate after a drain apply", () => {
	it("displaces idle tasks, waits for busy ones and leaves settled tasks alone", async () => {
		const cli = fresh();
		await applySnapshot(cli, "ABC", securityReviewEdit(KANBAN_SPEC), null);
		const idle = await idleTaskIn(cli, "security_review", "idle");
		const busy = await idleTaskIn(cli, "security_review", "busy");
		liveCore(cli, busy.coreTaskId).effectName = "build";
		const v1 = cli.store.latestFlowVersion(cli.project.id)?.id;
		await applySnapshot(cli, "ABC", KANBAN_SPEC, 1);
		const v2 = cli.store.latestFlowVersion(cli.project.id)?.id;
		const migrate = () => cli.json(["flow", "migrate"]);

		expect(cli.store.taskFlowVersion(idle.task.id)).toBe(v1);
		expect((await migrate()).body).toMatchObject({
			version: 2,
			draining: [busy.task.key],
			displaced: [idle.task.key],
		});

		cli.fake.hooks.finish(busy.coreTaskId);

		expect((await migrate()).body).toMatchObject({
			draining: [],
			displaced: [busy.task.key],
		});

		await settleDisplaced(cli, [idle.coreTaskId, busy.coreTaskId]);

		for (const { task, coreTaskId } of [idle, busy]) {
			expect(liveCore(cli, coreTaskId).stageName).toBe("needs_human");
			expect(cli.store.taskFlowVersion(task.id)).toBe(v2);
		}

		expect((await migrate()).body).toMatchObject({
			migrated: [],
			displaced: [],
			draining: [],
			unfinished: [],
		});
	});
});
