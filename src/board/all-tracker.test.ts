import { describe, expect, it } from "vitest";
import { z } from "zod";
import { createTestBoard } from "../../test/fakes/board.js";
import { BOARD_SPEC } from "../../test/fixtures/version-specs.js";
import { setupContract } from "../setup/index.js";
import { CommentKind } from "../store/index.js";
import {
	ALL_TRACKER_ID,
	namesAllTracker,
	PICK_PROJECT,
} from "./all-tracker.js";
import * as boardInputs from "./inputs.js";

const ALL = { trackerId: ALL_TRACKER_ID };

// Two projects: ABC (from createTestBoard) and XYZ, each with tasks.
const twoProjects = () => {
	const board = createTestBoard();
	const other = board.store.createProject({ prefix: "XYZ", name: "Other" });
	const addOther = (title: string) =>
		board.store.createTask({ projectId: other.id, title });

	return { board, other, addOther };
};

describe("the virtual all-projects tracker", () => {
	it("is listed first, then the projects in their order", async () => {
		const { board, other } = twoProjects();
		const projects = await board.handlers.projects();

		expect(projects.map((item) => item.id)).toEqual([
			ALL_TRACKER_ID,
			board.projectId,
			other.id,
		]);
		expect(projects[0]).toEqual({
			id: "all",
			prefix: "ALL",
			projectId: "all",
			projectName: "All projects",
		});
	});

	it("serves every project's rows in project order, each with its own tracker", async () => {
		const { board, other, addOther } = twoProjects();
		board.addTask("first");
		addOther("second");
		board.addTask("third");

		const rows = await board.handlers.board(ALL);

		expect(rows.map((row) => [row.key, row.tracker])).toEqual([
			["ABC-1", board.projectId],
			["ABC-2", board.projectId],
			["XYZ-1", other.id],
		]);
		expect(await board.handlers.board({ trackerId: other.id })).toHaveLength(1);
	});

	it("merges the layouts of every project", () => {
		const { board, other } = twoProjects();
		board.state.up = false;
		board.store.addFlowVersion(other.id, JSON.stringify(BOARD_SPEC));

		const stages = board.handlers.layout(ALL).columns.map((item) => item.stage);

		expect(stages).toContain("security");
		expect(stages).toContain("backlog");
		expect(new Set(stages).size).toBe(stages.length);
	});

	it("skips a project whose layout cannot be read, with a warning", () => {
		const { board, other } = twoProjects();
		board.state.up = false;
		board.store.addFlowVersion(other.id, "{");

		expect(board.handlers.layout(ALL).columns.length).toBeGreaterThan(0);
		expect(board.warnings.join("\n")).toContain(`layout of ${other.id}`);
	});

	it("lists the activity of every project newest first", () => {
		const { board, addOther } = twoProjects();
		const mine = board.addTask("mine");
		const theirs = addOther("theirs");
		const say = (taskId: string, body: string) =>
			board.store.addComment({
				taskId,
				kind: CommentKind.User,
				authorName: "You",
				body,
			});

		say(mine.id, "one");
		say(theirs.id, "two");
		say(mine.id, "three");

		const events = board.handlers.activity(ALL);

		expect(events.map((event) => [event.taskKey, event.text])).toEqual([
			["ABC-1", "three"],
			["XYZ-1", "two"],
			["ABC-1", "one"],
		]);
	});
});

describe("RPCs that need one project refuse the virtual tracker", () => {
	const FIELDS = ["trackerId", "tracker", "projectId"];
	const projectField = (schema: unknown) =>
		schema instanceof z.ZodObject
			? FIELDS.find((name) => Object.keys(schema.shape).includes(name))
			: undefined;
	const scopedSchemas = (module: Record<string, unknown>) =>
		Object.entries(module)
			.filter(([, schema]) => projectField(schema) !== undefined)
			.map(([name]) => name)
			.sort();
	const scoped = [
		{ method: "create", field: "tracker" },
		{ method: "configGet", field: "projectId" },
		{ method: "configSet", field: "projectId" },
		{ method: "configReset", field: "projectId" },
		{ method: "projectArchive", field: "tracker" },
		{ method: "projectRename", field: "tracker" },
		{ method: "projectDelete", field: "tracker" },
		...Object.entries(setupContract).map(([method, entry]) => ({
			method,
			field: projectField(entry.input) ?? "",
		})),
	];

	// A new input schema naming a project must join `scoped` (and realProject in handlers.ts).
	it("knows every input schema that names a project", () => {
		expect(scopedSchemas(boardInputs)).toEqual([
			"configResetInput",
			"configSetInput",
			"createInput",
			"projectInput",
			"trackerInput",
		]);
		expect(scoped.every((item) => item.field !== "")).toBe(true);
		expect(scoped.map((item) => item.method).sort()).toEqual([
			"configGet",
			"configReset",
			"configSet",
			"create",
			"describeFlow",
			"flowDraft",
			"flowPreview",
			"projectArchive",
			"projectDelete",
			"projectRename",
			"projectSettings",
			"saveSettings",
			"setupApply",
			"setupState",
		]);
	});

	it.each(scoped)(
		"$method refuses with a clear message",
		async ({ method, field }) => {
			const { board } = twoProjects();
			const handler: unknown = Reflect.get(board.handlers, method);
			const call = async () => {
				if (typeof handler !== "function") {
					throw new Error(`no handler ${method}`);
				}

				return handler({ [field]: ALL_TRACKER_ID, title: "x", spec: {} });
			};

			await expect(call()).rejects.toThrow(PICK_PROJECT);
			expect(board.store.listTasks()).toHaveLength(0);
		},
	);

	it("names the virtual tracker in any project field only", () => {
		expect(namesAllTracker({ trackerId: "all" })).toBe(true);
		expect(namesAllTracker({ tracker: "all" })).toBe(true);
		expect(namesAllTracker({ projectId: "all" })).toBe(true);
		expect(namesAllTracker({ key: "all" })).toBe(false);
		expect(namesAllTracker({ trackerId: "abc" })).toBe(false);
		expect(namesAllTracker(null)).toBe(false);
	});

	it("still creates a task in a real project", async () => {
		const { board, other } = twoProjects();
		const detail = await board.handlers.create({
			tracker: other.id,
			title: "real",
		});

		expect(detail.task.key).toBe("XYZ-1");
	});
});
