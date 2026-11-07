import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { addVersion } from "../../test/fakes/versioned-tasks.js";
import { securityReviewEdit } from "../../test/fixtures/security-review.js";
import { KANBAN_SPEC } from "../spec/index.js";

const fresh = versionedClis();
const rollback = (...args: string[]) => ["flow", "rollback", ...args];

describe("flow rollback to the active spec", () => {
	it("stores nothing when the target already is the active spec", async () => {
		const cli = fresh();
		addVersion(cli, securityReviewEdit(KANBAN_SPEC));
		addVersion(cli, KANBAN_SPEC);
		const active = await cli.run(rollback("2", "--base", "2"));
		await cli.run(rollback("1", "--base", "2"));
		const copy = await cli.json(rollback("1", "--base", "3"));

		expect(active).toMatchObject({
			exitCode: 0,
			stdout: "ABC already runs version 2; nothing stored",
		});
		expect(copy.body).toMatchObject({ target: 1, version: 3, stored: false });
		expect((await cli.run(rollback("1", "--base", "3"))).stdout).toBe(
			"ABC already runs version 3 (the spec of version 1); nothing stored",
		);
		expect(cli.published).toHaveLength(1);
	});

	it("stores nothing for builtin on a fresh project", async () => {
		const cli = fresh();
		const result = await cli.json(rollback("builtin", "--base", "builtin"));

		expect(result).toMatchObject({
			exitCode: 0,
			body: { target: null, version: null, stored: false },
		});
		expect(cli.store.listFlowVersions(cli.project.id)).toEqual([]);
	});
});
