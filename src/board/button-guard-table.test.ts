import { afterEach, describe, expect, it, vi } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion, idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import { CONTROLS_SPEC } from "../../test/fixtures/button-specs.js";
import { kanban } from "../../test/fixtures/spec-helpers.js";
import { labelIn } from "../spec/index.js";
import { BUTTON_EFFECTS, ButtonId } from "./button-effects.js";
import { boardHandlers } from "./handlers.js";
import { STOP_EFFECTS } from "./stop-effects.js";

type Handlers = ReturnType<typeof boardHandlers>;
type Call = (handlers: Handlers, key: string) => Promise<unknown>;

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const KEYED = { key: "ABC-1", version: 1 };

// Each control's RPC, the kanban stage it is shown in, and the effect it sends first.
const CONTROLS: { [Button in ButtonId]: [string, Call] } = {
	[ButtonId.Approve]: ["review", (handlers, key) => handlers.approve({ key })],
	[ButtonId.Retry]: ["needs_human", (handlers) => handlers.retry(KEYED)],
	[ButtonId.Rebuild]: ["needs_human", (handlers) => handlers.rebuild(KEYED)],
	[ButtonId.Investigate]: [
		"needs_human",
		(handlers, key) => handlers.investigate({ key }),
	],
	[ButtonId.MarkMerged]: [
		"needs_human",
		(handlers) => handlers.markMerged(KEYED),
	],
	[ButtonId.Revert]: ["done", (handlers, key) => handlers.revert({ key })],
	[ButtonId.Cancel]: ["needs_human", (handlers) => handlers.cancel(KEYED)],
	[ButtonId.Adopt]: ["needs_human", (handlers, key) => handlers.adopt({ key })],
	[ButtonId.ResolveConflicts]: [
		"needs_human",
		(handlers) => handlers.resolveConflicts(KEYED),
	],
	[ButtonId.Release]: ["building", (handlers) => handlers.release(KEYED)],
	[ButtonId.RequestChanges]: [
		"review",
		(handlers, key) => handlers.requestChanges({ key, comment: "redo" }),
	],
};

const ROWS: [string, string, string, Call][] = [
	...Object.values(ButtonId).map((id): [string, string, string, Call] => [
		id,
		CONTROLS[id][0],
		BUTTON_EFFECTS[id][0],
		CONTROLS[id][1],
	]),
	...(["todo", "backlog", "canceled"] as const).map(
		(target): [string, string, string, Call] => [
			`stop to ${target}`,
			"building",
			STOP_EFFECTS[target],
			(handlers) => handlers.stop({ ...KEYED, to: target }),
		],
	),
];

// The effects a call sent to the core, its refusal, and the comments it wrote.
const sent = async (spec: unknown, stage: string, call: Call) => {
	current = createVersionedEngine();
	addVersion(current, spec);
	const { task } = await idleTaskIn(current, stage);
	const core = vi.spyOn(current.fake.core, "call");
	const handlers = boardHandlers(versionedBoard(current).ports);
	const error = await call(handlers, task.key).then(
		() => undefined,
		(reason: unknown) => (reason instanceof Error ? reason.message : reason),
	);

	return {
		effects: core.mock.calls.map(([, effectName]) => effectName),
		error,
		comments: current.store.listComments(task.id).length,
	};
};

describe("legacy button rpcs per control", () => {
	it.each(ROWS)(
		"%s is refused in a custom stage",
		async (_name, _stage, effect, call) => {
			expect(await sent(CONTROLS_SPEC, "triage", call)).toEqual({
				effects: [],
				error: `Gaffer: ${labelIn(CONTROLS_SPEC, effect)} is a flow action here; use Flow actions`,
				comments: 0,
			});
		},
	);

	it.each(ROWS)(
		"%s sends its effect under a KANBAN copy",
		async (_name, stage, effect, call) => {
			expect((await sent(kanban(), stage, call)).effects).toEqual([effect]);
		},
	);
});
