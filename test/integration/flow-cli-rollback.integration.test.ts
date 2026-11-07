import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { ApplyMode } from "../../src/versions/index.js";
import { applySnapshot } from "../fakes/flow-cli-steps.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { idleTaskIn } from "../fakes/versioned-tasks.js";
import { securityReviewEdit } from "../fixtures/security-review.js";

const fresh = versionedClis();
const storedSpecs = (cli: ReturnType<typeof fresh>) =>
	cli.store.listFlowVersions(cli.project.id).map((row) => JSON.parse(row.spec));

describe("flow rollback after a migrating apply", () => {
	it("brings the removed stage back as a new version", async () => {
		const cli = fresh();
		await applySnapshot(cli, "ABC", securityReviewEdit(KANBAN_SPEC), null);
		const { task } = await idleTaskIn(cli, "security_review");
		const migrated = await applySnapshot(
			cli,
			"ABC",
			KANBAN_SPEC,
			1,
			ApplyMode.Migrate,
		);

		expect(migrated.stdout).toContain(`displaced: ${task.key}`);

		const rolled = await cli.json(["flow", "rollback", "1", "--base", "2"]);
		const [v1, , v3] = storedSpecs(cli);

		expect(rolled.body).toMatchObject({ target: 1, version: 3, stored: true });
		expect(v3).toEqual(v1);
	});
});
