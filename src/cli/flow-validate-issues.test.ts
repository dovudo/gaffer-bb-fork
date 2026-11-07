import { describe, expect, it } from "vitest";
import { validateRun } from "../../test/fakes/flow-validate.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import {
	actionsPlus,
	kanban,
	without,
} from "../../test/fixtures/spec-helpers.js";
import type { FlowSpec } from "../spec/index.js";
import { VALIDATE_HINT } from "./flow-hints.js";

const fresh = versionedClis();

// The refusal of `flow validate` for `spec`; nothing may be stored or published.
const refusalOf = async (spec: FlowSpec) => {
	const run = await validateRun(fresh(), spec);

	expect(run).toMatchObject({
		body: { error: { code: "invalid_spec", hint: VALIDATE_HINT } },
		stored: 0,
		published: 0,
	});

	return run.stderr;
};

describe("flow validate issues", () => {
	it("needs a needs_human stage", async () => {
		const spec = kanban();
		const stderr = await refusalOf({
			...spec,
			stages: without(spec.stages, ["needs_human"]),
		});

		expect(stderr).toContain("needs_human");
	});

	it("refuses a build block as an action", async () => {
		const spec = kanban();
		const review = { actions: actionsPlus(spec, "review", "build") };
		const stderr = await refusalOf({
			...spec,
			stages: { ...spec.stages, review },
		});

		expect(stderr).toContain("stages.review.actions: build is a build block");
	});
});
