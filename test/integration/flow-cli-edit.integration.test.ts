import { describe, expect, it } from "vitest";
import {
	applySnapshot,
	snapshotOf,
	WORK_DIR,
} from "../fakes/flow-cli-steps.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { idleTaskIn, liveCore } from "../fakes/versioned-tasks.js";
import { securityReviewEdit } from "../fixtures/security-review.js";

const fresh = versionedClis();

describe("an agent adds a security-review stage through the flow CLI", () => {
	it("shows, edits, validates and applies, and new tasks reach the new action", async () => {
		const cli = fresh();
		const snapshot = await snapshotOf(cli, "ABC");
		const edited = securityReviewEdit(snapshot.spec);
		cli.files[`${WORK_DIR}/flow.json`] = JSON.stringify(edited);
		const validated = await cli.run(
			["flow", "validate", "flow.json", "--project", "ABC"],
			{ cwd: WORK_DIR },
		);

		expect(snapshot.version).toBeNull();
		expect(validated.stdout).toMatch(/^valid\nstages\.security_review:/u);
		expect((await applySnapshot(cli, "ABC", edited, null)).exitCode).toBe(0);
		expect((await cli.run(["flow", "history"])).stdout).toMatch(
			/\n1 .* active$/u,
		);

		// With a running engine and a core stage, show's Actions come from readState → pinnedActions over
		// the core task's pin (src/cli/show-text.ts, src/engine/read.ts), not from the store's stage.
		const { task, coreTaskId } = await idleTaskIn(cli, "review");
		const v1 = cli.store.latestFlowVersion(cli.project.id);
		const corePin = cli.engine.versions.pinned.ofTask(
			liveCore(cli, coreTaskId),
		);
		const text = await cli.run(["show", task.key]);
		const json = await cli.json(["show", task.key]);

		expect(cli.store.taskFlowVersion(task.id)).toBe(v1?.id);
		expect(corePin).toMatchObject({ ok: true, version: 1 });
		expect(text.stdout).toMatch(/Actions +.*securityReview/u);
		expect(json.body).toMatchObject({
			engine: {
				actions: expect.arrayContaining([
					expect.objectContaining({ effect: "securityReview" }),
				]),
			},
		});
	});
});
