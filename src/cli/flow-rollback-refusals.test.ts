import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { addVersion } from "../../test/fakes/versioned-tasks.js";
import { actionsPlus, kanban } from "../../test/fixtures/spec-helpers.js";
import { STALE_FLOW } from "../engine/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { rollbackBaseHint, rollbackHint } from "./flow-hints.js";

const fresh = versionedClis();
const rollback = (...args: string[]) => ["flow", "rollback", ...args];

describe("flow rollback refusals", () => {
	it("fails with version_not_found for an unknown version", async () => {
		const cli = fresh();
		addVersion(cli, KANBAN_SPEC);

		expect((await cli.json(rollback("9", "--base", "1"))).body).toMatchObject({
			error: { code: "version_not_found", hint: rollbackHint(undefined) },
		});
	});

	it("refuses a stale --base even when the target is the active spec", async () => {
		const cli = fresh();
		addVersion(cli, KANBAN_SPEC);
		const json = await cli.json(
			rollback("1", "--base", "builtin", "--project", "ABC"),
		);

		expect(json.body).toMatchObject({
			error: {
				code: "refused",
				message: STALE_FLOW,
				hint: rollbackBaseHint("ABC"),
			},
		});
		expect(cli.published).toEqual([]);
	});

	it("refuses a stored version the build rule rejects with the rollback hint", async () => {
		const cli = fresh();
		const spec = kanban();
		const review = { actions: actionsPlus(spec, "review", "build") };
		addVersion(cli, { ...spec, stages: { ...spec.stages, review } });
		addVersion(cli, KANBAN_SPEC);
		const text = await cli.run(rollback("1", "--base", "2"));
		const json = await cli.json(rollback("1", "--base", "2"));

		expect(text.stderr).toContain(
			"stages.review.actions: build is a build block",
		);
		expect(json.body).toMatchObject({
			error: { code: "invalid_spec", hint: rollbackHint(undefined) },
		});
		expect(cli.store.listFlowVersions(cli.project.id)).toHaveLength(2);
		expect(cli.published).toEqual([]);
	});
});
