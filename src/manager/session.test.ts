import { describe, expect, it } from "vitest";
import { BOARD } from "./fixtures.js";
import { placeOf, sourceDirOf } from "./place.js";
import { createManager } from "./session.js";
import { MANAGER_KEY, type ManagerSpawn } from "./types.js";

const world = (options: { failIn?: string } = {}) => {
	const kv = new Map<string, unknown>();
	const spawned: ManagerSpawn[] = [];
	const archived: string[] = [];
	const sent: { threadId: string; text: string }[] = [];
	const gone = new Set<string>();
	const manager = createManager({
		kv: {
			get: async (key) => kv.get(key),
			set: async (key, value) => {
				kv.set(key, value);
			},
		},
		threads: {
			archive: async (threadId) => {
				archived.push(threadId);
				gone.add(threadId);
			},
			get: async (threadId) => ({
				status: "idle",
				deleted: gone.has(threadId),
			}),
			send: async (threadId, text) => {
				sent.push({ threadId, text });
			},
			resolveHostId: async () => "host_local",
		},
		spawn: async (input) => {
			if (input.workdir !== null && input.workdir === options.failIn) {
				throw new Error("no such directory");
			}

			spawned.push(input);

			return `thr_${spawned.length}`;
		},
		place: async () => ({
			projectId: "proj_src",
			workdir: "/src/gaffer-bb",
			note: null,
		}),
		personal: async () => "proj_personal",
		snapshot: async () => BOARD,
		warn: () => {},
	});

	return { manager, kv, spawned, archived, sent, gone };
};

describe("the manager's thread", () => {
	it("is spawned once, visible, as Opus in the plugin's source, and stored", async () => {
		const test = world();

		expect(await test.manager.open()).toEqual({
			threadId: "thr_1",
			note: null,
		});
		expect(await test.manager.open()).toEqual({
			threadId: "thr_1",
			note: null,
		});
		expect(test.spawned).toHaveLength(1);
		expect(test.spawned[0]).toMatchObject({
			projectId: "proj_src",
			workdir: "/src/gaffer-bb",
			title: "Gaffer · менеджер",
			preset: {
				providerId: "claude-code",
				modelId: "claude-opus-5-5",
				permissionMode: "auto",
			},
		});
		expect(test.spawned[0]?.prompt).toContain("Waiting for the owner (2):");
		expect(test.kv.get(MANAGER_KEY)).toEqual({ threadId: "thr_1", note: null });
	});

	it("starts once for two opens at the same time", async () => {
		const test = world();

		await Promise.all([test.manager.open(), test.manager.open()]);

		expect(test.spawned).toHaveLength(1);
	});

	it("starts again when the stored thread was deleted or archived elsewhere", async () => {
		const test = world();

		await test.manager.open();
		test.gone.add("thr_1");

		expect((await test.manager.open()).threadId).toBe("thr_2");
		expect(test.kv.get(MANAGER_KEY)).toEqual({ threadId: "thr_2", note: null });
	});

	it("a new session archives the old thread and stores a fresh one", async () => {
		const test = world();

		await test.manager.open();

		expect((await test.manager.renew()).threadId).toBe("thr_2");
		expect(test.archived).toEqual(["thr_1"]);
		expect(test.kv.get(MANAGER_KEY)).toEqual({ threadId: "thr_2", note: null });
		expect(test.spawned[1]?.prompt).toContain("The board now:");
	});

	it("«Обновить контекст» sends the board into the same thread", async () => {
		const test = world();

		await test.manager.open();
		await test.manager.refresh();

		expect(test.spawned).toHaveLength(1);
		expect(test.sent).toEqual([
			{ threadId: "thr_1", text: expect.stringContaining("fresh snapshot") },
		]);
	});

	it("falls back to Personal without a directory, and says so", async () => {
		const test = world({ failIn: "/src/gaffer-bb" });
		const thread = await test.manager.open();

		expect(test.spawned[0]).toMatchObject({
			projectId: "proj_personal",
			workdir: null,
		});
		expect(thread.note).toContain("Personal");
	});
});

describe("placeOf", () => {
	it("reuses the ready environment whose directory holds the plugin, the closest one", () => {
		const environments = [
			{
				id: "env_far",
				projectId: "p_personal",
				path: "/work",
				status: "ready",
				lifecycle: { phase: "active" },
			},
			{
				id: "env_near",
				projectId: "p_personal",
				path: "/work/stack",
				status: "ready",
				lifecycle: { phase: "active" },
			},
			{
				id: "env_gone",
				projectId: "p_personal",
				path: "/work/stack/gaffer-bb",
				status: "destroyed",
				lifecycle: { phase: "destroyed" },
			},
		];
		const place = placeOf({
			setting: "",
			source: "path:/work/stack/gaffer-bb",
			projects: [{ id: "p_personal", kind: "personal", sources: [] }],
			environments,
		});

		expect(place).toEqual({
			projectId: "p_personal",
			workdir: "/work/stack/gaffer-bb",
			note: null,
			environmentId: "env_near",
		});
	});

	const projects = [
		{ id: "proj_personal", kind: "personal", sources: [] },
		{ id: "proj_stack", kind: "standard", sources: [{ path: "/work/stack" }] },
	];

	it("reads the plugin's checkout from its install source", () => {
		expect(sourceDirOf("path:/work/gaffer-bb")).toBe("/work/gaffer-bb");
		expect(sourceDirOf("npm:gaffer-bb@1.0.0")).toBeNull();
	});

	it("runs in the bb project that holds the checkout", () => {
		expect(
			placeOf({ setting: "", source: "path:/work/stack/gaffer-bb", projects }),
		).toEqual({
			projectId: "proj_stack",
			workdir: "/work/stack/gaffer-bb",
			note: null,
		});
	});

	it("runs in Personal with the checkout when no project holds it", () => {
		expect(
			placeOf({ setting: "", source: "path:/elsewhere/gaffer-bb", projects }),
		).toEqual({
			projectId: "proj_personal",
			workdir: "/elsewhere/gaffer-bb",
			note: null,
		});
	});

	it("takes the setting over the install source", () => {
		expect(
			placeOf({ setting: " /mine ", source: "path:/work/stack", projects })
				.workdir,
		).toBe("/mine");
	});

	it("runs in Personal without a directory and says so when nothing names one", () => {
		const place = placeOf({ setting: "", source: undefined, projects });

		expect(place).toMatchObject({ projectId: "proj_personal", workdir: null });
		expect(place.note).toContain("managerWorkdir");
	});

	it("does not take a sibling directory with a common prefix for the project's", () => {
		expect(
			placeOf({ setting: "/work/stack-other", source: undefined, projects })
				.projectId,
		).toBe("proj_personal");
	});
});
