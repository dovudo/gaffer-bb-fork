import type { Task } from "gaffer";
import { describe, expect, it } from "vitest";
import { BlockKind } from "../blocks/index.js";
import type { BoardData } from "../flow/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { minimalSpec } from "../spec/test-spec.js";
import { waitingOf } from "./waiting.js";

const spec = (block: BlockKind): FlowSpec => ({
	...minimalSpec(),
	stages: { sleeping: { actions: ["later"] } },
	effects: {
		later: { block, params: { stage: "todo" }, label: "Later" },
	},
});
const core = (data: Partial<BoardData>, stageName = "sleeping") =>
	({
		stageName,
		data: { taskId: "t1", ...data },
	}) as unknown as Task<BoardData>;
const pinned = (value: FlowSpec) =>
	({ ok: true as const, spec: value }) as never;

describe("waitingOf", () => {
	it("gives the time, what for and how many waits, in a stage with a wake action", () => {
		expect(
			waitingOf(
				pinned(spec(BlockKind.Wake)),
				core({
					waitUntil: "2026-03-10T13:00:00Z",
					waitFor: "the file holds ok",
					waitCount: 3,
				}),
			),
		).toEqual({
			until: "2026-03-10T13:00:00Z",
			waitFor: "the file holds ok",
			count: 3,
		});
	});

	it("has null for what is missing: a wait without a text counts as the first", () => {
		expect(
			waitingOf(
				pinned(spec(BlockKind.Wake)),
				core({ waitUntil: "2026-03-10T13:00:00Z" }),
			),
		).toEqual({ until: "2026-03-10T13:00:00Z", waitFor: null, count: 0 });
	});

	it("is null when the stage has no wake action, whatever the data says or the stage is called", () => {
		const data = { waitUntil: "2026-03-10T13:00:00Z" };

		expect(waitingOf(pinned(spec(BlockKind.Goto)), core(data))).toBeNull();
		expect(waitingOf(pinned(KANBAN_SPEC), core(data, "waiting"))).toBeNull();
	});

	it("is null without a time, without a task or under an unreadable pin", () => {
		expect(waitingOf(pinned(spec(BlockKind.Wake)), core({}))).toBeNull();
		expect(waitingOf(pinned(spec(BlockKind.Wake)), undefined)).toBeNull();
		expect(
			waitingOf(
				{ ok: false, reason: "bad" } as never,
				core({ waitUntil: "2026-03-10T13:00:00Z" }),
			),
		).toBeNull();
	});
});
