import { describe, expect, it } from "vitest";
import { validateRun } from "../../test/fakes/flow-validate.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import { BlockKind } from "../blocks/index.js";
import {
	EFFECT_NAME_RULE,
	type FlowSpec,
	STAGE_ID_RULE,
} from "../spec/index.js";
import { VALIDATE_HINT } from "./flow-hints.js";

// Any valid effect, under the names these cases refuse.
const GOTO_EFFECT = {
	block: BlockKind.Goto,
	params: { stage: "todo" },
	label: "Go",
};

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

describe("flow validate names", () => {
	it("names the rule for a bad stage id", async () => {
		const spec = kanban();
		const stages = { ...spec.stages, "Security-Review": { actions: [] } };

		expect(await refusalOf({ ...spec, stages })).toContain(
			`stages.Security-Review: ${STAGE_ID_RULE}`,
		);
	});

	it("names the rule for a bad effect name", async () => {
		const spec = kanban();
		const effects = { ...spec.effects, security_review: GOTO_EFFECT };

		expect(await refusalOf({ ...spec, effects })).toContain(
			`effects.security_review: ${EFFECT_NAME_RULE}`,
		);
	});

	it("refuses a reserved effect name", async () => {
		const spec = kanban();
		const stderr = await refusalOf({
			...spec,
			effects: { ...spec.effects, repin: GOTO_EFFECT },
		});

		expect(stderr).toContain("effects.repin");
	});
});
