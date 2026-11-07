import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";

const create = [
	"preset",
	"create",
	"--name",
	"builder",
	"--provider",
	"codex",
	"--model",
	"gpt",
	"--reasoning",
	"high",
	"--permission",
	"auto",
];

describe("preset", () => {
	it("creates, shows, lists, updates and deletes", async () => {
		const cli = createTestCli();

		const created = await cli.json(create);
		const updated = await cli.json([
			"preset",
			"update",
			"builder",
			"--model",
			"other",
			"--instructions",
			"be brief",
		]);
		const shown = await cli.run(["preset", "show", "builder"]);
		const listed = await cli.run(["preset", "list"]);
		const deleted = await cli.json(["preset", "delete", "builder"]);

		expect(created.body.preset).toMatchObject({
			environmentKind: "worktree",
			instructions: "",
		});
		expect(updated.body.preset).toMatchObject({
			modelId: "other",
			providerId: "codex",
			instructions: "be brief",
		});
		expect(shown.stdout).toContain("Model         other");
		expect(listed.stdout).toContain(
			"builder  codex     other  high       auto",
		);
		expect(deleted.body).toEqual({ deleted: "builder" });
		expect(cli.store.listPresets()).toEqual([]);
	});

	it("refuses a duplicate, a missing preset and a bad reasoning level", async () => {
		const cli = createTestCli();
		await cli.run(create);

		const again = await cli.json(create);
		const missing = await cli.json(["preset", "show", "nope"]);
		const bad = await cli.json([
			"preset",
			"update",
			"builder",
			"--reasoning",
			"wild",
		]);

		expect(again.body.error.code).toBe("already_exists");
		expect(missing.body.error.code).toBe("preset_not_found");
		expect(bad.body.error.code).toBe("invalid_value");
	});
});
