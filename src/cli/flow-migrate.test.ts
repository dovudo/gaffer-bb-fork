import { describe, expect, it } from "vitest";
import { applySnapshot } from "../../test/fakes/flow-cli-steps.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import { CHANGED_CHANNEL } from "../engine/index.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { showHint } from "./flow-hints.js";

const fresh = versionedClis();
const migrate = ["flow", "migrate"];

describe("flow migrate", () => {
	it("has nothing to migrate without stored versions", async () => {
		const cli = fresh();
		const text = await cli.run(migrate);
		const json = await cli.json(migrate);

		expect(text.stdout).toBe("ABC has no stored versions; nothing to migrate");
		expect(json.body).toMatchObject({ version: null, migrated: [] });
		expect(cli.published).toEqual([]);
	});

	it("moves a drained task to the latest version with one engine publish", async () => {
		const cli = fresh();
		const { task } = await idleTaskIn(cli, "backlog");
		await applySnapshot(cli, "ABC", KANBAN_SPEC, null);
		const before = cli.published.length;
		const result = await cli.run(migrate);

		expect(result.stdout).toBe(
			`Migrated ABC to version 1\nmigrated: ${task.key}`,
		);
		expect(cli.published.slice(before)).toEqual([
			{ channel: CHANGED_CHANNEL, payload: {} },
		]);
		expect(cli.changes).toEqual([]);
		expect(cli.store.taskFlowVersion(task.id)).not.toBeNull();
	});

	it("fails on a corrupt latest version with the recovery hint", async () => {
		const cli = fresh();
		cli.store.addFlowVersion(cli.project.id, "not json");
		const json = await cli.json([...migrate, "--project", "ABC"]);

		expect(json.body).toMatchObject({
			error: { code: "invalid_version", hint: showHint("ABC") },
		});
	});
});
