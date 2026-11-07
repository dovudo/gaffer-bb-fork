import { describe, expect, it } from "vitest";
import { STAGES } from "../../src/cli/parse.js";
import { applySnapshot } from "../fakes/flow-cli-steps.js";
import { versionedClis } from "../fakes/versioned-cli.js";
import { CLI_SPEC } from "../fixtures/cli-flow.js";

const fresh = versionedClis();

// A CLI failure body with `error`.
const failed = (error: unknown) => ({ ok: false, error });

const coreIdOf = (cli: ReturnType<typeof fresh>, key: string) => {
	const task = cli.store.listTasks({}).find((each) => each.key === key);
	const coreTaskId = task && cli.store.getCoreTask(task.id)?.coreTaskId;

	if (!coreTaskId) {
		throw new Error(`no core task for ${key}`);
	}

	return coreTaskId;
};

// Runs a CLI move and lets the fake core finish its effect in the target stage.
const moved = async (
	cli: ReturnType<typeof fresh>,
	key: string,
	to: string,
) => {
	const result = await cli.json(["move", key, to]);
	cli.fake.hooks.finish(coreIdOf(cli, key), to);

	return result.body;
};

describe("an agent operates a custom flow from the CLI", () => {
	it("moves through custom stages and runs a change request", async () => {
		const cli = fresh();
		expect((await applySnapshot(cli, "ABC", CLI_SPEC, null)).exitCode).toBe(0);
		await cli.json(["create", "--title", "One", "--project", "ABC"]);
		await cli.json(["create", "--title", "Two", "--project", "ABC"]);

		for (const key of ["ABC-1", "ABC-2"]) {
			expect(await moved(cli, key, "todo")).toEqual({
				ok: true,
				effect: "plan",
			});
			expect(await moved(cli, key, "security")).toEqual({
				ok: true,
				effect: "toSecurity",
			});
		}

		expect(await moved(cli, "ABC-1", "review")).toEqual({
			ok: true,
			effect: "toReview",
		});
		expect(
			(await cli.json(["action", "ABC-2", "redo", "--comment", "add a test"]))
				.body,
		).toEqual({ ok: true, effect: "redo" });

		const one = await cli.json(["show", "ABC-1"]);
		const two = await cli.json(["show", "ABC-2"]);

		expect(one).toMatchObject({ body: { engine: { stage: "review" } } });
		expect(two).toMatchObject({
			body: {
				engine: { stage: "security" },
				comments: [{ kind: "user", body: "add a test" }],
			},
		});
	});

	it("names the flow's own stages for a typo", async () => {
		const cli = fresh();
		await applySnapshot(cli, "ABC", CLI_SPEC, null);
		await cli.json(["create", "--title", "One", "--project", "ABC"]);

		const result = await cli.json(["move", "ABC-1", "secruity"]);

		expect(result.body).toEqual(
			failed({
				code: "invalid_value",
				message: "unknown stage: secruity",
				hint: `one of: ${[...STAGES, "security", "parked"].join(", ")}`,
			}),
		);
	});
});
