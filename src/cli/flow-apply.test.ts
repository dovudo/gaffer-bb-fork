import { describe, expect, it } from "vitest";
import { applySnapshot, WORK_DIR } from "../../test/fakes/flow-cli-steps.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { securityReviewEdit } from "../../test/fixtures/security-review.js";
import { CHANGED_CHANNEL } from "../engine/index.js";
import { KANBAN_SPEC } from "../spec/index.js";

const fresh = versionedClis();
const apply = (base: string) => ["flow", "apply", "flow.json", "--base", base];

describe("flow apply", () => {
	it("stores version 1 on the built-in kanban and drains by default", async () => {
		const cli = fresh();
		const result = await applySnapshot(cli, "ABC", KANBAN_SPEC, null);

		expect(result).toMatchObject({
			exitCode: 0,
			stdout:
				"Applied flow version 1 to ABC (drain); existing tasks stay on their version. To move them: bb gaffer-bb flow migrate --project ABC",
		});
		expect(cli.published).toEqual([{ channel: CHANGED_CHANNEL, payload: {} }]);
		expect(cli.changes).toEqual([]);
	});

	it("stores the next version on --base 1 and answers with empty lists", async () => {
		const cli = fresh({
			[`${WORK_DIR}/flow.json`]: JSON.stringify(
				securityReviewEdit(KANBAN_SPEC),
			),
		});
		await applySnapshot(cli, "ABC", KANBAN_SPEC, null);
		cli.files[`${WORK_DIR}/flow.json`] = JSON.stringify(
			securityReviewEdit(KANBAN_SPEC),
		);
		const result = await cli.json(apply("1"), { cwd: WORK_DIR });

		expect(result).toEqual({
			exitCode: 0,
			body: {
				project: cli.project,
				version: 2,
				warnings: [expect.stringContaining("stages.security_review:")],
				migrated: [],
				displaced: [],
				draining: [],
				unfinished: [],
			},
		});
		expect(cli.published).toHaveLength(2);
		expect(cli.changes).toEqual([]);
	});
});
