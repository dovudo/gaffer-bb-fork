import { describe, expect, it, vi } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { CLI_SPEC, TODO_REWORK_SPEC } from "../../test/fixtures/cli-flow.js";
import { STAGES } from "./parse.js";

const newCli = versionedClis();

// A CLI failure body with `error`.
const failed = (error: unknown) => ({ ok: false, error });

// A CLI whose task ABC-1 sits idle in `stage`, pinned to `spec` (null: no version), and the core calls.
const taskIn = async (spec: unknown, stage: string) => {
	const cli = newCli();

	if (spec !== null) {
		addVersion(cli, spec);
	}

	const { coreTaskId } = await idleTaskIn(cli, stage);
	const call = vi.spyOn(cli.fake.core, "call");

	return { cli, coreTaskId, call };
};

describe("move under a custom flow", () => {
	it("moves into a custom stage and back through its goto", async () => {
		const { cli, coreTaskId } = await taskIn(CLI_SPEC, "todo");

		const into = await cli.run(["move", "ABC-1", "security"]);
		cli.fake.hooks.finish(coreTaskId, "security");
		const out = await cli.json(["move", "ABC-1", "review"]);

		expect(into.stdout).toBe("ABC-1: moved to security (toSecurity)");
		expect(out.body).toEqual({ ok: true, effect: "toReview" });
		expect(liveCore(cli, coreTaskId).effectName).toBe("toReview");
	});

	it.each([
		[
			"security",
			"done",
			"Gaffer: security → done is not allowed; use To review or Redo or Cancel",
		],
		["parked", "review", "Gaffer: parked → review is not allowed"],
	])("refuses %s → %s with the engine's reason", async (from, to, message) => {
		const { cli } = await taskIn(CLI_SPEC, from);

		expect((await cli.json(["move", "ABC-1", to])).body).toEqual(
			failed({
				code: "refused",
				message,
				hint: "run `bb gaffer-bb show <key>` to see the allowed actions",
			}),
		);
	});

	it("runs rework for review → building, and refuses a redefined rework", async () => {
		const kanban = await taskIn(CLI_SPEC, "review");
		expect((await kanban.cli.json(["move", "ABC-1", "building"])).body).toEqual(
			{ ok: true, effect: "rework" },
		);
		kanban.cli.reset();

		const redefined = await taskIn(TODO_REWORK_SPEC, "review");
		const result = await redefined.cli.json(["move", "ABC-1", "building"]);

		expect(result).toMatchObject({
			body: {
				error: {
					message:
						"Gaffer: review → building is not a board move in flow version 1; use the task's actions",
				},
			},
		});
		expect(redefined.call).not.toHaveBeenCalled();
	});

	it("rejects a stage the pin does not define before the engine", async () => {
		const { cli, call } = await taskIn(CLI_SPEC, "todo");

		const result = await cli.json(["move", "ABC-1", "secrity"]);

		expect(result.body).toEqual(
			failed({
				code: "invalid_value",
				message: "unknown stage: secrity",
				hint: `one of: ${[...STAGES, "security", "parked"].join(", ")}`,
			}),
		);
		expect(call).not.toHaveBeenCalled();
	});

	it("keeps kanban's output for a typo and a valid move", async () => {
		const { cli } = await taskIn(null, "review");

		const typo = await cli.json(["move", "ABC-1", "reviw"]);
		const moved = await cli.run(["move", "ABC-1", "building"]);

		expect(typo).toEqual({
			exitCode: 1,
			body: {
				ok: false,
				error: {
					code: "invalid_value",
					message: "unknown stage: reviw",
					hint: `one of: ${STAGES.join(", ")}`,
				},
			},
		});
		expect(moved.stdout).toBe("ABC-1: moved to building (rework)");
	});
});
