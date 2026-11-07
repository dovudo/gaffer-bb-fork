import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";

describe("attach, detach and threads", () => {
	it("attaches the invoking thread, lists it and detaches it", async () => {
		const cli = createTestCli();
		cli.addTask("One");
		cli.infos.set("thr_1", { status: "idle", deleted: false });

		const attached = await cli.json(["attach", "ABC-1"], { threadId: "thr_1" });
		const listed = await cli.run(["threads", "ABC-1"]);
		const detached = await cli.json(["detach", "ABC-1"], { threadId: "thr_1" });

		expect(attached.body.thread).toMatchObject({
			threadId: "thr_1",
			presetName: "attached",
		});
		expect(listed.stdout).toContain("thr_1");
		expect(detached.body).toEqual({ threadId: "thr_1" });
		expect((await cli.run(["threads", "ABC-1"])).stdout).toBe(
			"No attached threads.",
		);
	});

	it("needs a thread id outside a thread and knows when a thread is missing", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const none = await cli.json(["attach", "ABC-1"]);
		const gone = await cli.json(["attach", "ABC-1", "--thread", "thr_x"]);
		const loose = await cli.json(["detach", "ABC-1", "--thread", "thr_x"]);

		expect(none.body.error.code).toBe("missing_required");
		expect(gone.body.error.code).toBe("thread_not_found");
		expect(loose.body.error.code).toBe("not_attached");
	});
});

describe("status", () => {
	it("counts tasks per stage", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const status = await cli.json(["status"]);

		expect(status.body).toEqual({
			engine: { ready: true, message: null },
			tasks: { backlog: 1 },
		});
	});
});
