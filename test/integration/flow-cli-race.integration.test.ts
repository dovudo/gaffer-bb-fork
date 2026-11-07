import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { applySnapshot, snapshotOf } from "../fakes/flow-cli-steps.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { securityReviewEdit } from "../fixtures/security-review.js";

const fresh = versionedClis();

describe("two flow edits race", () => {
	it("refuses the edit made on a stale snapshot and applies it redone", async () => {
		const cli = fresh();
		const stale = await snapshotOf(cli, "ABC");
		await applySnapshot(cli, "ABC", { ...KANBAN_SPEC, name: "other" }, null);
		const published = cli.published.length;
		const refused = await applySnapshot(
			cli,
			"ABC",
			securityReviewEdit(stale.spec),
			stale.version,
		);

		expect(refused.exitCode).toBe(1);
		expect(refused.stderr).toContain(
			"run `bb gaffer-bb flow show --json --project ABC` once",
		);
		expect(cli.store.listFlowVersions(cli.project.id)).toHaveLength(1);
		expect(cli.published).toHaveLength(published);

		const fresher = await snapshotOf(cli, "ABC");
		const applied = await applySnapshot(
			cli,
			"ABC",
			securityReviewEdit(fresher.spec),
			fresher.version,
		);

		expect(applied.stdout).toMatch(/^Applied flow version 2 to ABC/u);
		expect(cli.store.latestFlowVersion(cli.project.id)?.spec).toContain(
			'"name":"other"',
		);
	});
});
