import { describe, expect, it } from "vitest";
import { WORK_DIR } from "../../test/fakes/flow-cli-steps.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { versionHint } from "./flow-hints.js";

const fresh = versionedClis();
const ctx = { cwd: WORK_DIR };
const apply = ["flow", "apply", "flow.json"];

describe("flow apply input", () => {
	it("rejects a bad --base and a bad --mode", async () => {
		const cli = fresh({
			[`${WORK_DIR}/flow.json`]: JSON.stringify(KANBAN_SPEC),
		});
		const base = await cli.json([...apply, "--base", "x"], ctx);
		const mode = await cli.json(
			[...apply, "--base", "builtin", "--mode", "bogus"],
			ctx,
		);

		expect(base.body).toMatchObject({
			error: { code: "invalid_value", hint: versionHint(undefined) },
		});
		expect(mode.exitCode).not.toBe(0);
		expect(cli.store.listFlowVersions(cli.project.id)).toEqual([]);
	});
});
