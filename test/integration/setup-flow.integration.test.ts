import { afterEach, describe, expect, it } from "vitest";
import { boardHandlers } from "../../src/board/handlers.js";
import { STALE_FLOW } from "../../src/engine/index.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { versionedBoard } from "../fakes/versioned-board.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const setup = () => {
	current = createVersionedEngine();
	const board = versionedBoard(current);
	const linked = current.store.createProject({
		prefix: "SET",
		name: "Setup",
		bbProjectId: "bb-project-1",
	});

	return {
		...board,
		versioned: current,
		linked,
		handlers: boardHandlers(board.ports),
	};
};

describe("setup over the board RPC", () => {
	it("applies kanban to a fresh project once and refuses a stale second apply", async () => {
		const test = setup();
		const trackerId = test.linked.id;
		const apply = () =>
			test.handlers.setupApply({
				trackerId,
				spec: KANBAN_SPEC,
				baseVersion: null,
			});

		expect(test.handlers.setupState({ trackerId }).needsFlow).toBe(true);
		expect(
			await test.handlers.flowPreview({ trackerId, spec: KANBAN_SPEC }),
		).toMatchObject({
			ok: true,
			changes: [],
			base: "built-in kanban",
			openTasks: 0,
		});
		expect(await apply()).toMatchObject({ ok: true, version: 1 });
		expect(test.handlers.setupState({ trackerId }).needsFlow).toBe(false);
		expect(test.settles.count).toBe(1);
		expect(test.changes.count).toBe(0);
		expect(
			test.handlers.layout({ trackerId }).columns.map((column) => column.stage),
		).toEqual(KANBAN_SPEC.columns.map((column) => column.stage));
		expect(await apply()).toEqual({ ok: false, issues: [STALE_FLOW] });
	});

	it("shows an implicit flow and counts a task with no core task by its stored stage", async () => {
		const test = setup();
		const trackerId = test.versioned.project.id;
		test.versioned.addTask("Open");

		expect(test.handlers.setupState({ trackerId })).toMatchObject({
			needsFlow: false,
			implicitFlow: true,
		});
		expect(
			await test.handlers.flowPreview({ trackerId, spec: KANBAN_SPEC }),
		).toMatchObject({
			ok: true,
			openTasks: 1,
		});
	});
});
