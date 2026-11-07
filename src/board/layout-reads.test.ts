import { afterEach, describe, expect, it, vi } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion, idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import { frozenColumns } from "../../test/fixtures/kanban-frozen/index.js";
import { BOARD_SPEC } from "../../test/fixtures/version-specs.js";
import { boardHandlers } from "./handlers.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const setup = () => {
	current = createVersionedEngine();
	const board = versionedBoard(current);

	return {
		test: current,
		board,
		handlers: boardHandlers(board.ports),
		trackerId: current.project.id,
	};
};

describe("layout", () => {
	it("serves kanban's columns while the project has no version", () => {
		const { handlers, trackerId } = setup();

		expect(handlers.layout({ trackerId })).toEqual({
			columns: frozenColumns(),
			fallback: [],
		});
	});

	it("serves the latest version, with or without the engine", () => {
		const { test, board, handlers, trackerId } = setup();
		addVersion(test, BOARD_SPEC);
		const stages = () =>
			handlers.layout({ trackerId }).columns.map((column) => column.stage);

		expect(stages().at(-1)).toBe("security");
		board.state.up = false;
		expect(stages().at(-1)).toBe("security");
	});

	it("fails with the reason of an unreadable latest version", () => {
		const { test, handlers, trackerId } = setup();
		test.store.addFlowVersion(trackerId, "{");

		expect(() => handlers.layout({ trackerId })).toThrow(
			`Gaffer: flow version 1 of project ${trackerId} is invalid`,
		);
	});
});

describe("rows and details under a pin", () => {
	it("carry the raw stage, the pinned actions and the hidden effects", async () => {
		const { test, handlers, trackerId } = setup();
		addVersion(test, BOARD_SPEC);
		const { task } = await idleTaskIn(test, "security");

		const [row] = await handlers.board({ trackerId });
		const detail = await handlers.task({ key: task.key });

		expect(row).toMatchObject({ stage: "security", status: "backlog" });
		expect(row?.actions.map((action) => action.effect)).toEqual([
			"toBacklog",
			"redo",
			"cancel",
		]);
		expect(row?.hiddenEffects).toContain("stop");
		expect(detail).toMatchObject({
			stage: "security",
			stageTitle: "Security",
			actions: row?.actions,
			hiddenEffects: row?.hiddenEffects,
		});
	});

	it("read each stored version once per board call without the engine", async () => {
		const { test, board, handlers, trackerId } = setup();
		addVersion(test, BOARD_SPEC);
		await idleTaskIn(test, "backlog");
		await idleTaskIn(test, "backlog");
		board.state.up = false;
		const reads = vi.spyOn(test.store, "getFlowVersion");

		const rows = await handlers.board({ trackerId });

		expect(rows.map((row) => row.actions.at(-1)?.effect)).toEqual([
			"toSecurity",
			"toSecurity",
		]);
		expect(reads).toHaveBeenCalledTimes(1);
	});
});
