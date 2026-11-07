import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { cliSpec } from "./index.js";

describe("action and move", () => {
	it("runs an allowed effect", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const result = await cli.json(["action", "ABC-1", "plan"]);

		expect(result).toEqual({ exitCode: 0, body: { ok: true, effect: "plan" } });
		expect([...cli.fake.tasks.values()][0]?.effectName).toBe("plan");
	});

	it("refuses with the engine's reason", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const result = await cli.json(["action", "ABC-1", "approve"]);

		expect(result.exitCode).toBe(1);
		expect(result.body.error).toMatchObject({
			code: "refused",
			message: "Gaffer: approve is not allowed in backlog",
		});
	});

	it("rejects an unknown effect and lists the valid ones", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const result = await cli.json(["action", "ABC-1", "fly"]);

		expect(result.body.error).toMatchObject({ code: "invalid_value" });
		expect(result.body.error.hint).toContain("markMerged");
	});

	it("moves through the flow rules", async () => {
		const cli = createTestCli();
		cli.addTask("One");

		const moved = await cli.json(["move", "ABC-1", "todo"]);
		const refused = await cli.json(["move", "ABC-1", "done"]);

		expect(moved.body).toEqual({ ok: true, effect: "plan" });
		expect(refused.body.error.code).toBe("refused");
	});

	it("says the engine is starting when it is not built", async () => {
		const cli = createTestCli();
		cli.addTask("One");
		const starting = cliSpec({
			store: cli.store,
			engine: () => null,
			threads: cli.threads,
			readFile: async () => "",
			changed: () => {},
			engineStatus: () => ({ ready: false, message: "booting" }),
		});

		const result = await starting.run(
			["action", "ABC-1", "plan", "--json"],
			{},
		);

		expect(JSON.parse(result.stdout ?? "").error.code).toBe("engine_starting");
	});
});
