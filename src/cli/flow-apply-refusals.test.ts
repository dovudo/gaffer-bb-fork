import { describe, expect, it } from "vitest";
import { applySnapshot, WORK_DIR } from "../../test/fakes/flow-cli-steps.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { kanban, without } from "../../test/fixtures/spec-helpers.js";
import { STALE_FLOW } from "../engine/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { flowHint, VALIDATE_HINT } from "./flow-hints.js";

const fresh = versionedClis();
const ctx = { cwd: WORK_DIR };
const apply = ["flow", "apply", "flow.json"];

describe("flow apply refusals", () => {
	it("refuses a stale --base with the flow hint and stores nothing", async () => {
		const cli = fresh();
		await applySnapshot(cli, "ABC", KANBAN_SPEC, null);
		const text = await applySnapshot(cli, "ABC", KANBAN_SPEC, null);
		const json = await cli.json(
			[...apply, "--project", "ABC", "--base", "builtin"],
			ctx,
		);

		expect(text.exitCode).toBe(1);
		expect(text.stderr).toContain(STALE_FLOW);
		expect(json.body).toMatchObject({
			error: { code: "refused", hint: flowHint("ABC") },
		});
		expect(cli.store.listFlowVersions(cli.project.id)).toHaveLength(1);
		expect(cli.published).toHaveLength(1);
	});

	it("omits --project from the hint when the command was not given it", async () => {
		const cli = fresh({
			[`${WORK_DIR}/flow.json`]: JSON.stringify(KANBAN_SPEC),
		});
		await cli.run([...apply, "--base", "builtin"], ctx);
		const json = await cli.json([...apply, "--base", "builtin"], ctx);

		expect(json.body).toMatchObject({ error: { hint: flowHint(undefined) } });
	});

	it("refuses a spec without needs_human with the validate hint", async () => {
		const spec = kanban();
		const cli = fresh();
		const result = await applySnapshot(
			cli,
			"ABC",
			{ ...spec, stages: without(spec.stages, ["needs_human"]) },
			null,
		);

		expect(result.exitCode).toBe(1);
		expect(result.stderr).toContain(VALIDATE_HINT);
		expect(cli.store.listFlowVersions(cli.project.id)).toEqual([]);
		expect(cli.published).toEqual([]);
	});
});
