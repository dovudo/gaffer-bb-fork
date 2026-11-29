import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";

describe("projects", () => {
	it("creates, lists and shows a project", async () => {
		const cli = createTestCli();

		const created = await cli.json(
			["project", "create", "--name", "Big Thing"],
			{ projectId: "proj_1" },
		);
		const listed = await cli.run(["project", "list"]);
		const shown = await cli.json(["project", "show", "bigthing"]);

		expect(created.body.project).toMatchObject({
			prefix: "BIGTHING",
			bbProjectId: "proj_1",
		});
		expect(listed.stdout).toContain(
			"BIGTHING  Big Thing  active  -       0     proj_1",
		);
		expect(shown.body.project.name).toBe("Big Thing");
		expect(cli.changes).toHaveLength(1);
	});

	it("rejects a bad or taken prefix in the error shape", async () => {
		const cli = createTestCli();

		const bad = await cli.json([
			"project",
			"create",
			"--name",
			"X",
			"--prefix",
			"1x",
		]);
		const taken = await cli.json([
			"project",
			"create",
			"--name",
			"X",
			"--prefix",
			"ABC",
		]);

		expect(bad.body).toMatchObject({
			ok: false,
			error: { code: "invalid_value" },
		});
		expect(taken.body).toMatchObject({
			ok: false,
			error: { code: "command_failed" },
		});
	});
});

describe("tasks", () => {
	it("creates a task on its own preset, and refuses an unknown one (ADR 0092)", async () => {
		const cli = createTestCli();

		await cli.run([
			"preset",
			"create",
			"--name",
			"haiku-builder",
			"--provider",
			"claude-code",
			"--model",
			"claude-haiku-5-5",
			"--reasoning",
			"low",
			"--permission",
			"auto",
		]);

		const created = await cli.run([
			"create",
			"--title",
			"Fix it",
			"--preset",
			"haiku-builder",
		]);
		const refused = await cli.run([
			"create",
			"--title",
			"Other",
			"--preset",
			"ghost",
		]);

		expect(created.stdout).toContain("(preset haiku-builder)");
		expect(
			cli.store.taskPresetOverride(cli.store.listTasks()[0]?.id ?? ""),
		).toBe("haiku-builder");
		expect(refused.stderr).toContain("preset ghost does not exist");
		expect(cli.store.listTasks()).toHaveLength(1);
	});

	it("creates a task with labels in the only project", async () => {
		const cli = createTestCli({ "/spec.md": "the spec" });

		const created = await cli.json([
			"create",
			"--title",
			"Fix it",
			"--priority",
			"high",
			"--label",
			"bug,ui",
			"--description-file",
			"/spec.md",
		]);

		expect(created.body.task).toMatchObject({
			key: "ABC-1",
			stage: "backlog",
			priority: "high",
			description: "the spec",
			labels: ["bug", "ui"],
		});
	});

	it("lists with filters and a limit", async () => {
		const cli = createTestCli();
		cli.addTask("Login bug");
		cli.addTask("Logout bug");
		cli.addTask("Other");

		const found = await cli.json(["list", "--search", "bug", "--limit", "1"]);
		const stage = await cli.run(["list", "--stage", "review"]);

		expect(found.body.total).toBe(2);
		expect(found.body.tasks.map((task: { key: string }) => task.key)).toEqual([
			"ABC-1",
		]);
		expect(stage.stdout).toBe("No tasks.");
	});

	it("shows engine actions, comments and threads", async () => {
		const cli = createTestCli();
		const task = cli.addTask("One");
		cli.store.addComment({
			taskId: task.id,
			kind: "user",
			authorName: "me",
			body: "hello",
		});

		const shown = await cli.run(["show", "abc-1"]);

		expect(shown.stdout).toContain("Actions   plan, start, cancel");
		expect(shown.stdout).toContain("### me · user");
		expect(shown.stdout).toContain("Threads:\nNone.");
	});

	it("updates fields and labels", async () => {
		const cli = createTestCli();
		const task = cli.addTask("One");
		cli.store.addLabel(task.id, "old");

		const updated = await cli.json([
			"update",
			"ABC-1",
			"--title",
			"Two",
			"--add-label",
			"new",
			"--remove-label",
			"old",
		]);
		const empty = await cli.json(["update", "ABC-1"]);

		expect(updated.body.task).toMatchObject({ title: "Two", labels: ["new"] });
		expect(empty.body.error.code).toBe("missing_required");
	});

	it("reports an unknown task and an unknown option", async () => {
		const cli = createTestCli();

		const missing = await cli.json(["show", "ABC-9"]);
		const option = await cli.json(["list", "--nope"]);

		expect(missing.body.error).toMatchObject({ code: "task_not_found" });
		expect(option.body.error.code).toBe("unknown_option");
		expect(option.exitCode).not.toBe(0);
	});
});
