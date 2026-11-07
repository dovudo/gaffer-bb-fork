import { afterEach, describe, expect, it, vi } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { V1_SPEC } from "../../test/fixtures/version-specs.js";
import { ApplyMode } from "../versions/index.js";
import {
	applyFlowHandler,
	flowVersionsHandler,
	migrateFlowHandler,
} from "./flow.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const STARTING = { ok: false, issues: ["Gaffer engine is starting"] };

describe("flow RPC handlers", () => {
	it("answer starting without an engine", async () => {
		expect(await flowVersionsHandler(null, "p")).toEqual(STARTING);
		expect(
			await applyFlowHandler(null, {
				projectId: "p",
				spec: {},
				mode: ApplyMode.Drain,
			}),
		).toEqual(STARTING);
		expect(await migrateFlowHandler(null, "p")).toEqual(STARTING);
	});

	it("apply and migrate through the engine", async () => {
		current = createVersionedEngine();
		const { engine, project } = current;

		expect(
			await applyFlowHandler(engine, {
				projectId: project.id,
				spec: V1_SPEC,
				mode: ApplyMode.Drain,
			}),
		).toMatchObject({ ok: true, version: 1 });
		expect(await migrateFlowHandler(engine, project.id)).toMatchObject({
			ok: true,
			version: 1,
		});
	});

	it("answer a thrown error as issues", async () => {
		current = createVersionedEngine();
		vi.spyOn(current.store, "latestFlowVersion").mockImplementation(() => {
			throw new Error("disk");
		});

		expect(
			await migrateFlowHandler(current.engine, current.project.id),
		).toEqual({
			ok: false,
			issues: ["disk"],
		});
	});

	it("list versions with their stored spec or issue, and the pins, without failing on a bad row", async () => {
		current = createVersionedEngine();
		const { engine, project, store } = current;
		const text = store.addFlowVersion(project.id, "not json");
		const shape = store.addFlowVersion(project.id, '{"name":"x"}');
		const good = store.addFlowVersion(project.id, JSON.stringify(V1_SPEC));
		const task = current.addTask("pinned");
		const result = await flowVersionsHandler(engine, project.id);

		expect(result).toMatchObject({
			ok: true,
			versions: [
				{
					id: text.id,
					version: 1,
					spec: null,
					issue: expect.stringContaining("flow version 1"),
				},
				{
					id: shape.id,
					version: 2,
					spec: { name: "x" },
					issue: expect.stringContaining("flow version 2"),
				},
				{ id: good.id, version: 3, spec: V1_SPEC, issue: null },
			],
			pins: [{ taskId: task.id, key: "ABC-1", flowVersionId: good.id }],
		});
	});
});
