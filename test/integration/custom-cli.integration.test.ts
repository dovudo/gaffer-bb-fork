import { describe, expect, it } from "vitest";
import {
	applySnapshot,
	snapshotOf,
	WORK_DIR,
} from "../fakes/flow-cli-steps.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { customEdit } from "../fixtures/custom-spec.js";

const fresh = versionedClis();

describe("an agent adds a custom effect through the flow CLI", () => {
	it("validates readable errors, then applies a new version", async () => {
		const cli = fresh();
		const snapshot = await snapshotOf(cli, "ABC");
		const broken = customEdit(snapshot.spec, {
			command: "npm‮ test",
			pass: "review",
		});
		const edited = customEdit(snapshot.spec);
		cli.files[`${WORK_DIR}/bad.json`] = JSON.stringify(broken);
		const invalid = await cli.run(
			["flow", "validate", "bad.json", "--project", "ABC"],
			{ cwd: WORK_DIR },
		);

		expect(invalid.exitCode).not.toBe(0);
		expect(`${invalid.stdout ?? ""}${invalid.stderr ?? ""}`).toContain(
			"effects.lint.params.command: must not contain invisible format characters (bidi or zero-width)",
		);
		expect((await applySnapshot(cli, "ABC", edited, null)).exitCode).toBe(0);
		expect(cli.store.latestFlowVersion(cli.project.id)?.version).toBe(1);
		expect((await snapshotOf(cli, "ABC")).spec.effects.lint).toEqual(
			edited.effects.lint,
		);
	});
});
