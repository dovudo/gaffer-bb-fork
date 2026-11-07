import { describe, expect, it, vi } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { CLI_SPEC } from "../../test/fixtures/cli-flow.js";
import { CommentKind } from "../store/index.js";
import { EFFECTS } from "./parse.js";

const newCli = versionedClis();

// A CLI failure body with `error`.
const failed = (error: unknown) => ({ ok: false, error });

// A CLI whose task ABC-1 sits idle in `stage`, pinned to `spec` (null: no version), its comments and
// the core calls.
const taskIn = async (spec: unknown, stage: string) => {
	const cli = newCli();

	if (spec !== null) {
		addVersion(cli, spec);
	}

	const { task, coreTaskId } = await idleTaskIn(cli, stage);
	const call = vi.spyOn(cli.fake.core, "call");
	const comments = () =>
		cli.store
			.listComments(task.id)
			.map(({ kind, authorName, threadId, body }) => ({
				kind,
				authorName,
				threadId,
				body,
			}));

	return { cli, coreTaskId, call, comments };
};

const refusal = (message: string) => ({
	code: "refused",
	message,
	hint: "run `bb gaffer-bb show <key>` to see the allowed actions",
});

describe("action under a custom flow", () => {
	it("runs a spec-only action", async () => {
		const { cli, coreTaskId } = await taskIn(CLI_SPEC, "todo");

		const result = await cli.run(["action", "ABC-1", "toSecurity"]);

		expect(result.stdout).toBe("ABC-1: toSecurity done");
		expect(liveCore(cli, coreTaskId).effectName).toBe("toSecurity");
	});

	it("needs --comment for a change request and writes it as one user comment", async () => {
		const { cli, call, comments } = await taskIn(CLI_SPEC, "security");

		const bare = await cli.json(["action", "ABC-1", "redo"]);
		expect(bare.body).toEqual(
			failed(refusal("Gaffer: Redo needs a change request")),
		);
		expect(comments()).toEqual([]);
		expect(call).not.toHaveBeenCalled();

		const asked = await cli.json(
			["action", "ABC-1", "redo", "--comment", "tighten it"],
			{
				threadId: "thr-9",
			},
		);

		expect(asked.body).toEqual({ ok: true, effect: "redo" });
		expect(comments()).toEqual([
			{
				kind: CommentKind.User,
				authorName: "thr-9",
				threadId: "thr-9",
				body: "tighten it",
			},
		]);
		expect(cli.changes).toHaveLength(1);
	});

	it("writes `cli` as the author without a thread", async () => {
		const { cli, comments } = await taskIn(CLI_SPEC, "security");

		await cli.json(["action", "ABC-1", "redo", "--comment", "again"]);

		expect(comments()).toEqual([
			{
				kind: CommentKind.User,
				authorName: "cli",
				threadId: null,
				body: "again",
			},
		]);
	});

	it("keeps the change request when the core refuses the call", async () => {
		const { cli, coreTaskId, comments } = await taskIn(CLI_SPEC, "security");
		cli.fake.hooks.onBeforeCall(() => {
			liveCore(cli, coreTaskId).counter += 1;
		});

		const result = await cli.json([
			"action",
			"ABC-1",
			"redo",
			"--comment",
			"x",
		]);

		expect(result).toMatchObject({ body: { error: { code: "refused" } } });
		expect(comments()).toHaveLength(1);
	});

	it("refuses a comment on an action that takes none", async () => {
		const { cli, comments } = await taskIn(CLI_SPEC, "review");

		for (const [effect, label] of [
			["rework", "Request changes"],
			["approve", "Approve & merge"],
		]) {
			const result = await cli.json([
				"action",
				"ABC-1",
				`${effect}`,
				"--comment",
				"x",
			]);

			expect(result.body).toEqual(
				failed(refusal(`Gaffer: ${label} takes no comment`)),
			);
		}

		expect(comments()).toEqual([]);
	});

	it("refuses a blank comment before reading the task", async () => {
		const { cli, call } = await taskIn(CLI_SPEC, "security");

		const result = await cli.json([
			"action",
			"ABC-9",
			"redo",
			"--comment",
			" ",
		]);

		expect(result.body).toEqual(
			failed({
				code: "invalid_value",
				message: "comment must not be blank",
			}),
		);
		expect(call).not.toHaveBeenCalled();
	});

	it("runs built-in rework with the newest person comment", async () => {
		const { cli, coreTaskId } = await taskIn(CLI_SPEC, "review");

		await cli.json(["comment", "ABC-1", "--body", "use the cache"]);
		const result = await cli.json(["action", "ABC-1", "rework"]);

		expect(result.body).toEqual({ ok: true, effect: "rework" });
		expect(liveCore(cli, coreTaskId).effectName).toBe("rework");
	});

	it("refuses an action its stage does not list", async () => {
		const { cli } = await taskIn(CLI_SPEC, "security");

		const result = await cli.json(["action", "ABC-1", "toSecurity"]);

		expect(result.body).toEqual(
			failed(refusal("Gaffer: toSecurity is not allowed in security")),
		);
	});

	it("rejects a name the pin does not define, listing its own", async () => {
		const { cli, call } = await taskIn(CLI_SPEC, "security");

		const result = await cli.json(["action", "ABC-1", "rdo"]);

		expect(result.body).toEqual(
			failed({
				code: "invalid_value",
				message: "unknown effect: rdo",
				hint: `one of: ${[...EFFECTS, "toSecurity", "toReview", "toParked", "redo"].join(", ")}`,
			}),
		);
		expect(call).not.toHaveBeenCalled();
	});

	it.each(["strat", "enter"])(
		"keeps kanban's output for the typo %s",
		async (name) => {
			const { cli, call } = await taskIn(null, "backlog");

			expect(await cli.json(["action", "ABC-1", name])).toEqual({
				exitCode: 1,
				body: {
					ok: false,
					error: {
						code: "invalid_value",
						message: `unknown effect: ${name}`,
						hint: `one of: ${EFFECTS.join(", ")}`,
					},
				},
			});
			expect(call).not.toHaveBeenCalled();
		},
	);

	it("leaves an unreadable pin to the engine's reason", async () => {
		const { cli } = await taskIn({ name: "broken" }, "backlog");

		const action = await cli.json(["action", "ABC-1", "plan"]);
		const move = await cli.json(["move", "ABC-1", "todo"]);
		const unknown = await cli.json(["action", "ABC-1", "anything"]);

		expect(action).toMatchObject({
			body: {
				error: {
					code: "refused",
					message: expect.stringMatching(
						/^Gaffer: flow version 1 of project .* is invalid: /,
					),
				},
			},
		});
		expect(move.body).toEqual(action.body);
		expect(unknown.body).toEqual(
			failed(refusal("Gaffer: anything is not allowed here")),
		);
	});
});

describe("action under kanban", () => {
	it("keeps start, rework and cancel output", async () => {
		const todo = await taskIn(null, "todo");
		expect((await todo.cli.run(["action", "ABC-1", "start"])).stdout).toBe(
			"ABC-1: start done",
		);
		todo.cli.reset();

		const review = await taskIn(null, "review");
		expect(await review.cli.json(["action", "ABC-1", "rework"])).toEqual({
			exitCode: 0,
			body: { ok: true, effect: "rework" },
		});
		review.cli.reset();

		const done = await taskIn(null, "done");
		expect((await done.cli.json(["action", "ABC-1", "cancel"])).body).toEqual({
			ok: false,
			error: refusal("Gaffer: cancel is not allowed in done"),
		});
	});
});
