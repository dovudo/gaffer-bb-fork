import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { addVersion } from "../../test/fakes/versioned-tasks.js";
import { securityReviewEdit } from "../../test/fixtures/security-review.js";
import { CHANGED_CHANNEL } from "../engine/index.js";
import { KANBAN_SPEC } from "../spec/index.js";

const fresh = versionedClis();
const rollback = (...args: string[]) => ["flow", "rollback", ...args];
const SECURITY = securityReviewEdit(KANBAN_SPEC);

// v1 the security-review edit, v2 the kanban spec.
const twoVersions = () => {
	const cli = fresh();
	const v1 = addVersion(cli, SECURITY);
	addVersion(cli, KANBAN_SPEC);

	return { cli, v1 };
};

describe("flow rollback", () => {
	it("stores the target's spec as the next version", async () => {
		const { cli, v1 } = twoVersions();
		const json = await cli.json(rollback("1", "--base", "2"));
		const latest = cli.store.latestFlowVersion(cli.project.id);

		expect(json.body).toMatchObject({ target: 1, version: 3, stored: true });
		expect(latest && JSON.parse(latest.spec)).toEqual(JSON.parse(v1.spec));
		expect(cli.published).toEqual([{ channel: CHANGED_CHANNEL, payload: {} }]);
		expect(cli.changes).toEqual([]);
	});

	it("rolls back to the built-in kanban", async () => {
		const cli = fresh();
		addVersion(cli, SECURITY);
		const result = await cli.run(rollback("builtin", "--base", "1"));
		const latest = cli.store.latestFlowVersion(cli.project.id);

		expect(result.stdout).toBe(
			"Rolled back ABC to the built-in kanban as version 2 (drain); existing tasks stay on their version. To move them: bb gaffer-bb flow migrate --project ABC",
		);
		expect(latest && JSON.parse(latest.spec)).toEqual(KANBAN_SPEC);
	});

	it("names the mode in the migrate headline", async () => {
		const { cli } = twoVersions();
		const result = await cli.run(
			rollback("1", "--base", "2", "--mode", "migrate"),
		);

		expect(result.stdout?.split("\n")).toEqual([
			"Rolled back ABC to version 1 as version 3 (migrate)",
			expect.stringContaining("stages.security_review: not a built-in stage"),
		]);
	});
});
