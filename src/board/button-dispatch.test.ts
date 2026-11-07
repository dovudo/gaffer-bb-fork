import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { StageName } from "../flow/index.js";
import { BUTTON_EFFECTS, ButtonId } from "./button-effects.js";
import type { boardHandlers } from "./handlers.js";

type Handlers = ReturnType<typeof boardHandlers>;

// Compile-time: every ButtonId is the name of a board handler, the RPC method the app calls (ADR 0025).
const METHODS: (keyof Handlers)[] = Object.values(ButtonId);

// How each control calls its handler, and the stage its task sits in.
const CALLS: {
	[Button in ButtonId]: [
		StageName,
		(handlers: Handlers, key: string) => unknown,
	];
} = {
	[ButtonId.Approve]: [
		StageName.Review,
		(handlers, key) => handlers[ButtonId.Approve]({ key }),
	],
	[ButtonId.Retry]: [
		StageName.NeedsHuman,
		(handlers, key) => handlers[ButtonId.Retry]({ key, version: 1 }),
	],
	[ButtonId.Rebuild]: [
		StageName.NeedsHuman,
		(handlers, key) => handlers[ButtonId.Rebuild]({ key, version: 1 }),
	],
	[ButtonId.Investigate]: [
		StageName.NeedsHuman,
		(handlers, key) => handlers[ButtonId.Investigate]({ key }),
	],
	[ButtonId.MarkMerged]: [
		StageName.NeedsHuman,
		(handlers, key) => handlers[ButtonId.MarkMerged]({ key, version: 1 }),
	],
	[ButtonId.Revert]: [
		StageName.Done,
		(handlers, key) => handlers[ButtonId.Revert]({ key }),
	],
	[ButtonId.Cancel]: [
		StageName.NeedsHuman,
		(handlers, key) => handlers[ButtonId.Cancel]({ key, version: 1 }),
	],
	[ButtonId.Adopt]: [
		StageName.NeedsHuman,
		(handlers, key) => handlers[ButtonId.Adopt]({ key }),
	],
	[ButtonId.ResolveConflicts]: [
		StageName.NeedsHuman,
		(handlers, key) => handlers[ButtonId.ResolveConflicts]({ key, version: 1 }),
	],
	[ButtonId.Release]: [
		StageName.Building,
		(handlers, key) => handlers[ButtonId.Release]({ key, version: 1 }),
	],
	[ButtonId.RequestChanges]: [
		StageName.Review,
		(handlers, key) =>
			handlers[ButtonId.RequestChanges]({ key, comment: "redo" }),
	],
};

// The effect names the handler sent to the core; a refusal after the call (investigate waits for a
// thread that never comes) still counts the call.
const sent = async (id: ButtonId, stage: StageName = CALLS[id][0]) => {
	const board = createTestBoard();
	const task = await board.taskIn("work", stage);
	const effects: string[] = [];
	const call = board.engine.core.call;
	board.engine.core.call = (taskId, effectName, options) => {
		effects.push(effectName);

		return call(taskId, effectName, options);
	};

	await Promise.resolve(CALLS[id][1](board.handlers, task.key)).catch(() => {});

	return effects;
};

describe("button dispatch", () => {
	it("names a handler for every ButtonId", () => {
		expect(METHODS).toEqual(Object.values(ButtonId));
	});

	it.each(Object.values(ButtonId))(
		"%s sends its BUTTON_EFFECTS",
		async (id) => {
			expect(await sent(id)).toEqual([BUTTON_EFFECTS[id][0]]);
		},
	);

	it("release falls back to its second effect", async () => {
		expect(await sent(ButtonId.Release, StageName.Todo)).toEqual([
			BUTTON_EFFECTS[ButtonId.Release][1],
		]);
	});
});
