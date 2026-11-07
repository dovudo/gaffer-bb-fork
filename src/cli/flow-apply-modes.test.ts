import { describe, expect, it } from "vitest";
import { applySnapshot } from "../../test/fakes/flow-cli-steps.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { ApplyMode } from "../versions/index.js";
import { migrateCommand } from "./flow-hints.js";

const fresh = versionedClis();

describe("flow apply modes", () => {
	it("keeps tasks on their version under drain and names the migrate command", async () => {
		const cli = fresh();
		const { task } = await idleTaskIn(cli, "backlog");
		const result = await applySnapshot(cli, "ABC", KANBAN_SPEC, null);

		expect(result.stdout).toMatch(new RegExp(`${migrateCommand("ABC")}$`, "u"));
		expect(cli.store.taskFlowVersion(task.id)).toBeNull();
	});

	it("moves tasks under migrate and lists them", async () => {
		const cli = fresh();
		const { task } = await idleTaskIn(cli, "backlog");
		const result = await applySnapshot(
			cli,
			"ABC",
			KANBAN_SPEC,
			null,
			ApplyMode.Migrate,
		);

		expect(result.stdout).toBe(
			`Applied flow version 1 to ABC (migrate)\nmigrated: ${task.key}`,
		);
		expect(cli.store.taskFlowVersion(task.id)).not.toBeNull();
		expect(cli.published).toHaveLength(1);
	});
});
