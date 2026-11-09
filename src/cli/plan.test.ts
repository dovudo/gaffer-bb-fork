import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { addVersion } from "../../test/fakes/versioned-tasks.js";
import { readRecord } from "../plan/index.js";
import { parseFlowSpec } from "../spec/index.js";

const clis = versionedClis();

const withPlanner = (files: Record<string, string> = {}) => {
	const cli = clis(files);
	const parsed = parseFlowSpec(
		JSON.parse(
			readFileSync(
				new URL("../../flows-proposed/planner.flow.json", import.meta.url),
				"utf8",
			),
		),
	);

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("; "));
	}

	addVersion(cli, parsed.spec);

	return cli;
};

describe("bb gaffer-bb plan", () => {
	it("creates a goal from --goal-file and sends it to the planner", async () => {
		const cli = withPlanner({
			"/work/goal.md": "Ship the importer\nwith tests",
		});
		const result = await cli.json(
			[
				"plan",
				"--project",
				"ABC",
				"--goal-file",
				"/work/goal.md",
				"--notes",
				"use the queue",
			],
			{ cwd: "/" },
		);

		expect(result).toEqual({ exitCode: 0, body: { key: "ABC-1" } });

		const epic = cli.store.getTaskByKey("ABC-1");
		const record = epic && readRecord(cli.store, epic.id);

		expect(epic?.title).toBe("Ship the importer");
		expect(record).toMatchObject({
			goal: "Ship the importer\nwith tests",
			notes: "use the queue",
			status: "planning",
		});
		expect(cli.changes).toHaveLength(1);

		const core = [...cli.fake.tasks.values()][0];

		expect(core?.effectName).toBe("decompose");
	});

	it("shows the plan and says when a task is not a goal", async () => {
		const cli = withPlanner();

		await cli.run(["plan", "--project", "ABC", "--goal", "Do it"]);
		cli.addTask("plain");
		const shown = await cli.run(["plan-show", "ABC-1"]);
		const plain = await cli.json(["plan-show", "ABC-2"]);

		expect(shown.stdout).toContain("ABC-1: planning, round 1");
		expect(shown.stdout).toContain("No plan yet.");
		expect(plain.body).toMatchObject({ error: { code: "not_a_goal" } });
	});

	it("asks for a goal and refuses a project whose flow cannot plan", async () => {
		const cli = withPlanner();
		const missing = await cli.json(["plan", "--project", "ABC"]);

		expect(missing.body).toMatchObject({
			error: { code: "missing_required" },
		});

		const old = createTestCli();
		const refused = await old.json(["plan", "--project", "ABC", "--goal", "x"]);

		expect(JSON.stringify(refused.body)).toContain("has no planning");
		expect(old.store.listTasks()).toHaveLength(0);
	});
});

describe("bb gaffer-bb show", () => {
	it("names what a task waits for", async () => {
		const cli = withPlanner();
		const a = cli.addTask("first");
		const b = cli.addTask("second");

		cli.store.addEdge(a.id, b.id);

		const shown = await cli.run(["show", b.key]);

		expect(shown.stdout).toContain(`Waits for  ${a.key}`);
		expect((await cli.run(["show", a.key])).stdout).not.toContain("Waits for");
	});
});
