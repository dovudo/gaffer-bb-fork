import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { LiveStatus } from "../store/index.js";

const attach = (
	cli: ReturnType<typeof createTestCli>,
	taskId: string,
	threadId: string,
	liveStatus: LiveStatus,
) =>
	cli.store.attachThread({
		taskId,
		threadId,
		presetName: "p",
		title: "t",
		liveStatus,
	});

describe("comment", () => {
	it("is kind user from a person and kind agent from a thread", async () => {
		const cli = createTestCli({ "/c.md": "from file" });
		const task = cli.addTask("One");

		await cli.run(["comment", "ABC-1", "--body", "hi"]);
		await cli.run(["comment", "ABC-1", "--body-file", "/c.md"], {
			threadId: "thr_9",
		});

		expect(
			cli.store
				.listComments(task.id)
				.map((c) => [c.kind, c.authorName, c.threadId, c.body]),
		).toEqual([
			["user", "cli", null, "hi"],
			["agent", "thr_9", "thr_9", "from file"],
		]);
	});

	it("needs exactly one of body and body-file", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const none = await cli.json(["comment", "ABC-1"]);
		const blank = await cli.json(["comment", "ABC-1", "--body", "  "]);

		expect(none.body.error.code).toBe("missing_required");
		expect(blank.body.error.code).toBe("invalid_value");
	});

	it("steers the latest live thread with --notify", async () => {
		const cli = createTestCli();
		const task = cli.addTask("One");
		attach(cli, task.id, "thr_old", LiveStatus.Idle);
		attach(cli, task.id, "thr_new", LiveStatus.Working);
		attach(cli, task.id, "thr_dead", LiveStatus.Failed);

		const result = await cli.json([
			"comment",
			"ABC-1",
			"--body",
			"look",
			"--notify",
		]);

		expect(result.body.notified).toBe(true);
		expect(cli.sent).toEqual([
			{ threadId: "thr_new", text: expect.stringContaining("look") },
		]);
	});

	it("records the comment only when no thread is live", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const result = await cli.run([
			"comment",
			"ABC-1",
			"--body",
			"look",
			"--notify",
		]);

		expect(result.stdout).toContain("(no live thread to notify)");
		expect(cli.sent).toEqual([]);
	});
});
