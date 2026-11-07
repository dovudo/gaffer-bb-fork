import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { DragRule, KANBAN_SPEC } from "../spec/index.js";
import { writeSettingsRow } from "../store/test-db.js";
import { flowPreview } from "./preview.js";
import { setupState } from "./state.js";

describe("setupState", () => {
	it("needs a flow on a fresh project and has an implicit one once it holds tasks", () => {
		const test = createTestBoard();
		const fresh = setupState(test.ports, test.projectId);
		test.addTask("Open");

		expect(fresh).toMatchObject({
			needsFlow: true,
			implicitFlow: false,
			configured: false,
			version: null,
			flowName: "kanban",
			templates: { kanban: KANBAN_SPEC },
		});
		expect(setupState(test.ports, test.projectId)).toMatchObject({
			needsFlow: false,
			implicitFlow: true,
		});
		expect(() => setupState(test.ports, "missing")).toThrow(
			"Gaffer: project missing not found",
		);
	});

	it("blocks describe with the invalid-settings reason for a broken row", () => {
		const test = createTestBoard();
		writeSettingsRow(test.db, test.projectId, "not json");

		expect(setupState(test.ports, test.projectId).describeBlocked).toMatch(
			/^settings are invalid; open Settings and reset them \(/,
		);
		expect(test.source.calls.count).toBe(0);
	});
});

describe("flowPreview", () => {
	it("previews KANBAN_SPEC on a fresh project without writing", async () => {
		const test = createTestBoard();
		const preview = await flowPreview(test.ports, test.projectId, KANBAN_SPEC);

		expect(preview).toMatchObject({
			ok: true,
			changes: [],
			base: "built-in kanban",
			baseVersion: null,
			same: false,
			openTasks: 0,
			currentIssue: null,
		});
		expect(test.store.listFlowVersions(test.projectId)).toEqual([]);
		expect(test.source.calls.count).toBe(0);
	});

	it("counts open tasks by the core stage, else the stored one", async () => {
		const test = createTestBoard();
		await test.taskIn("Shipped", "done");
		test.addTask("Open");
		const preview = await flowPreview(test.ports, test.projectId, KANBAN_SPEC);

		expect(preview.ok && preview.openTasks).toBe(1);
	});

	it("takes the columns from the spec with columnRules", async () => {
		const test = createTestBoard();
		const spec = structuredClone(KANBAN_SPEC);
		spec.columns = spec.columns.map((column) =>
			column.stage === "backlog"
				? { stage: "backlog", title: "Ideas", icon: "inbox", drop: false }
				: column,
		);
		const preview = await flowPreview(test.ports, test.projectId, spec);
		const columns = preview.ok ? preview.columns : [];

		expect(columns.map((column) => column.stage)).toEqual(
			KANBAN_SPEC.columns.map((column) => column.stage),
		);
		expect(columns[0]).toEqual({
			stage: "backlog",
			title: "Ideas",
			icon: "inbox",
			drag: DragRule.Free,
			drop: false,
		});
		expect(preview.ok && preview.changes).toEqual(["changed column backlog"]);
	});

	it("returns issues for an invalid spec and STARTING without an engine", async () => {
		const test = createTestBoard();
		const invalid = await flowPreview(test.ports, test.projectId, {
			name: "x",
		});
		test.state.up = false;

		expect(invalid.ok).toBe(false);
		expect(await flowPreview(test.ports, test.projectId, KANBAN_SPEC)).toEqual({
			ok: false,
			issues: ["Gaffer engine is starting"],
		});
	});
});
