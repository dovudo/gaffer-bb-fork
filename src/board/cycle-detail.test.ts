import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { BOARD_SPEC } from "../../test/fixtures/version-specs.js";
import { contractOf } from "../contract/fixtures.js";
import { writeContract } from "../contract/index.js";
import { boardHandlers } from "./handlers.js";
import { taskDetail } from "./schema-detail.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const OPS: unknown = JSON.parse(
	readFileSync(
		new URL("../../flows-proposed/ops.v4.flow.json", import.meta.url),
		"utf8",
	),
);

// A task idle in `stage` under `spec`, with a contract and the loop's data when `loop` is given.
const setup = async (
	spec: unknown,
	stage: string,
	loop: Record<string, unknown> | null,
) => {
	current = createVersionedEngine();
	const test = current;
	const board = versionedBoard(test);

	addVersion(test, spec);

	const { task, coreTaskId } = await idleTaskIn(test, stage);

	if (loop) {
		writeContract(test.store, task.id, contractOf(), true);
		Object.assign(liveCore(test, coreTaskId).data, loop);
	}

	return { task, handlers: boardHandlers(board.ports), test, coreTaskId };
};

describe("the cycle in the task detail and the board rows", () => {
	it("is in the detail and as a brief in the row for a task in the loop", async () => {
		const { task, handlers } = await setup(OPS, "working", {
			evalRound: 1,
			evalProgress: [0],
			evalNext: "Do c2",
		});

		const detail = await handlers.task({ key: task.key });
		const row = (await handlers.board({ trackerId: task.projectId })).find(
			(entry) => entry.key === task.key,
		);

		expect(detail.cycle).toMatchObject({
			round: 2,
			maxRounds: 6,
			progress: { passed: 0, total: 2 },
			history: [0],
			nextHint: "Do c2",
		});
		expect(row?.cycle).toEqual({
			round: 2,
			maxRounds: 6,
			passed: 0,
			total: 2,
		});
	});

	it("survives the wire: the detail parses back unchanged", async () => {
		const { task, handlers } = await setup(OPS, "waiting", {
			evalRound: 2,
			evalProgress: [0, 1],
			waitUntil: "2026-11-11T09:00:00+00:00",
			waitFor: "the report",
		});
		const detail = await handlers.task({ key: task.key });
		const wire: unknown = JSON.parse(JSON.stringify(detail));

		expect(detail.cycle?.waiting).toBe(true);
		expect(taskDetail.parse(wire)).toEqual(detail);
	});

	it("is absent, with no key at all, for a task that never ran the loop", async () => {
		const { task, handlers } = await setup(OPS, "working", null);
		const detail = await handlers.task({ key: task.key });
		const row = (await handlers.board({ trackerId: task.projectId })).find(
			(entry) => entry.key === task.key,
		);

		expect("cycle" in detail).toBe(false);
		expect(row && "cycle" in row).toBe(false);
	});

	it("is absent under a flow without an evaluate stage", async () => {
		const { task, handlers } = await setup(BOARD_SPEC, "backlog", {
			evalRound: 1,
		});
		const detail = await handlers.task({ key: task.key });

		expect("cycle" in detail).toBe(false);
	});

	it("does not stop the panel from opening when the stored contract is corrupt", async () => {
		const { task, handlers, test } = await setup(OPS, "working", {
			evalRound: 1,
		});

		test.store.saveContractData(task.id, '{"broken":true}', false);

		const detail = await handlers.task({ key: task.key });

		expect(detail.task.key).toBe(task.key);
		expect("cycle" in detail).toBe(false);
	});
});
