import { describe, expect, it, vi } from "vitest";
import { rawData } from "../../test/fakes/raw-data.js";
import { V1_SPEC } from "../../test/fixtures/version-specs.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { openStore } from "../store/test-db.js";
import { pinOf } from "./pin-of.js";
import { pinnedSpecs } from "./pinned.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });

	return { store, project, pinned: pinnedSpecs(store) };
};

const taskWith = (flowVersionId: unknown) => ({
	id: "core-1",
	data: rawData({ taskId: "t1", flowVersionId }),
});

describe("pinnedSpecs", () => {
	it("reads null as KANBAN_SPEC and caches a stored version's parse", () => {
		const { store, project, pinned } = setup();
		const row = store.addFlowVersion(project.id, JSON.stringify(V1_SPEC));
		const read = vi.spyOn(store, "getFlowVersion");

		expect(pinned.ofVersion(null)).toEqual({
			ok: true,
			pin: null,
			version: null,
			spec: KANBAN_SPEC,
		});
		const first = pinned.ofVersion(row.id);
		expect(first).toEqual({ ok: true, pin: row.id, version: 1, spec: V1_SPEC });
		expect(pinned.ofVersion(row.id)).toBe(first);
		expect(read).toHaveBeenCalledTimes(1);
	});

	it("names the version and project of a bad row and an unknown id", () => {
		const { store, project, pinned } = setup();
		const text = store.addFlowVersion(project.id, "not json");
		const shape = store.addFlowVersion(
			project.id,
			JSON.stringify({ name: "x" }),
		);
		const prefix = `of project ${project.id} is invalid: `;

		expect(pinned.ofVersion(text.id)).toMatchObject({
			ok: false,
			reason: expect.stringContaining(`flow version 1 ${prefix}`),
		});
		expect(pinned.ofVersion(shape.id)).toMatchObject({
			ok: false,
			reason: expect.stringContaining(`flow version 2 ${prefix}stages:`),
		});
		expect(pinned.ofVersion(99)).toEqual({
			ok: false,
			reason: "flow version id 99 does not exist",
		});
	});

	it("lists KANBAN first, then every stored version, including ones added later", () => {
		const { store, project, pinned } = setup();

		expect(pinned.all()).toHaveLength(1);
		store.addFlowVersion(project.id, JSON.stringify(V1_SPEC));
		store.addFlowVersion(project.id, "{");

		expect(pinned.all().map((read) => read.ok)).toEqual([true, true, false]);
	});

	it("resolves a core task's pin through ofTask", () => {
		const { store, project, pinned } = setup();
		const row = store.addFlowVersion(project.id, JSON.stringify(V1_SPEC));

		expect(pinned.ofTask(taskWith(row.id))).toMatchObject({ spec: V1_SPEC });
		expect(pinned.ofTask(taskWith(undefined))).toMatchObject({ pin: null });
		expect(pinned.ofTask(taskWith("1"))).toMatchObject({ ok: false });
	});
});

describe("pinOf", () => {
	it("reads missing and null as built-in and refuses anything but a positive integer", () => {
		expect(pinOf({ id: "c", data: { taskId: "t1" } })).toEqual({
			ok: true,
			pin: null,
		});
		expect(pinOf(taskWith(null))).toEqual({ ok: true, pin: null });
		expect(pinOf(taskWith(3))).toEqual({ ok: true, pin: 3 });

		for (const value of ["3", -1, 0, 1.5]) {
			expect(pinOf(taskWith(value))).toEqual({
				ok: false,
				reason: `task t1 has a malformed flow version pin: ${JSON.stringify(value)}`,
			});
		}
	});
});
