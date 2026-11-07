import { afterEach, describe, expect, it } from "vitest";
import { applyFlowVersion } from "../../src/engine/index.js";
import { ApplyMode } from "../../src/versions/index.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import {
	DEPLOY_GOTO_SPEC,
	DEPLOY_MERGE_SPEC,
} from "../fixtures/version-specs.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// One registration serves every project, so an effect name's options hold across projects.
describe("apply across projects", () => {
	it("refuses another project's effect name with different options", async () => {
		current = createVersionedEngine();
		const test = current;
		const other = test.store.createProject({ prefix: "XYZ", name: "Other" });

		expect(
			await applyFlowVersion(
				test.engine,
				test.project.id,
				DEPLOY_GOTO_SPEC,
				ApplyMode.Drain,
			),
		).toMatchObject({ ok: true });
		expect(
			await applyFlowVersion(
				test.engine,
				other.id,
				DEPLOY_MERGE_SPEC,
				ApplyMode.Drain,
			),
		).toEqual({
			ok: false,
			issues: [
				"effects.deploy: limit, group or retries differ from the registered effect",
			],
		});
		expect(test.store.listFlowVersions(other.id)).toEqual([]);
		expect(test.engine.flow.effects.deploy?.limit).toBeUndefined();
	});
});
