import { describe, expect, it } from "vitest";
import { draftBoard } from "../../test/fakes/draft-board.js";
import { SECURITY_SPEC } from "../../test/fixtures/version-specs.js";
import { writeSettingsRow } from "../store/test-db.js";
import { DraftState } from "./draft-state.js";
import { draftHandlers } from "./handlers-draft.js";

const reply = (spec: unknown) =>
	`Here it is:\n\`\`\`json\n${JSON.stringify(spec)}\n\`\`\``;

describe("describeFlow", () => {
	it("throws each refusal reason and spawns nothing", async () => {
		const test = draftBoard();
		const { store } = test;
		const plain = store.createProject({ prefix: "PLN", name: "Plain" });
		const broken = store.createProject({ prefix: "BRK", name: "Broken" });
		const noPreset = store.createProject({ prefix: "NOP", name: "No preset" });
		const missing = store.createProject({ prefix: "MIS", name: "Missing" });
		const unlinked = store.createProject({ prefix: "UNL", name: "Unlinked" });
		writeSettingsRow(test.db, broken.id, "not json");
		store.updateSettings(noPreset.id, {});
		store.updateSettings(missing.id, { presetName: "gone" });
		store.updateSettings(unlinked.id, { presetName: "haiku-demo" });
		const noHost = draftHandlers({
			...test.ports,
			threads: {
				...test.threads.threads,
				resolveHostId: async () => undefined,
			},
		});
		const describe = (trackerId: string) =>
			test.handlers.describeFlow({ trackerId, description: "a flow" });

		await expect(describe("nope")).rejects.toThrow(
			"Gaffer: project nope not found",
		);
		await expect(describe(broken.id)).rejects.toThrow(
			"Gaffer: settings are invalid",
		);
		await expect(describe(plain.id)).rejects.toThrow(
			"Gaffer: settings are not configured",
		);
		await expect(describe(noPreset.id)).rejects.toThrow(
			"Gaffer: no agent preset",
		);
		await expect(describe(missing.id)).rejects.toThrow(
			"Gaffer: preset gone does not exist",
		);
		await expect(describe(unlinked.id)).rejects.toThrow(
			"not linked to a bb project",
		);
		test.source.path.value = null;
		await expect(describe(test.linked.id)).rejects.toThrow(
			"Gaffer: the bb project has no source path",
		);
		test.source.path.value = "/repo/demo";
		await expect(
			noHost.describeFlow({ trackerId: test.linked.id, description: "x" }),
		).rejects.toThrow("Gaffer: no connected host");
		expect(test.threads.spawned).toEqual([]);
	});

	it("spawns in the source path, else repoPath (also when bb is unreachable)", async () => {
		const test = draftBoard();
		const describe = () =>
			test.handlers.describeFlow({
				trackerId: test.linked.id,
				description: "a flow",
			});

		expect(await describe()).toEqual({
			threadId: "thread-1",
			path: "/repo/demo",
		});
		test.source.path.value = null;
		test.store.updateSettings(test.linked.id, { repoPath: "/repo/fallback" });
		expect(await describe()).toEqual({
			threadId: "thread-2",
			path: "/repo/fallback",
		});
		const unreachable = draftHandlers({
			...test.ports,
			sourcePath: () => Promise.reject(new Error("bb is down")),
		});
		expect(
			await unreachable.describeFlow({
				trackerId: test.linked.id,
				description: "x",
			}),
		).toEqual({ threadId: "thread-3", path: "/repo/fallback" });
		expect(test.threads.spawned[0]).toMatchObject({
			projectId: "bb-project-1",
			title: "SET · describe flow",
			worktreePath: "/repo/demo",
			preset: { name: "haiku-demo" },
		});
	});
	it("rejects when the host lookup fails, and spawns nothing", async () => {
		const test = draftBoard();
		const failing = draftHandlers({
			...test.ports,
			threads: {
				...test.threads.threads,
				resolveHostId: () => Promise.reject(new Error("bb is down")),
			},
		});

		await expect(
			failing.describeFlow({ trackerId: test.linked.id, description: "x" }),
		).rejects.toThrow("bb is down");
		expect(test.threads.spawned).toEqual([]);
	});
});

describe("flowDraft", () => {
	it("maps the thread to Running, Done and Failed", async () => {
		const test = draftBoard();
		const { threads } = test;
		const trackerId = test.linked.id;
		const draft = (threadId: string) =>
			test.handlers.flowDraft({ trackerId, threadId });
		await test.handlers.describeFlow({ trackerId, description: "a flow" });

		expect(await draft("thread-1")).toEqual({
			state: DraftState.Running,
			idle: false,
		});
		threads.infos.set("thread-1", { status: "idle", deleted: false });
		expect(await draft("thread-1")).toEqual({
			state: DraftState.Running,
			idle: true,
		});
		threads.outputs.set("thread-1", reply(SECURITY_SPEC));
		const done = await draft("thread-1");
		expect(done.state === DraftState.Done && done.preview).toMatchObject({
			ok: true,
			changes: expect.arrayContaining(["added stage security"]),
		});
		threads.outputs.set("thread-1", reply({ name: "x" }));
		const invalid = await draft("thread-1");
		expect(invalid.state === DraftState.Done && invalid.preview.ok).toBe(false);
		threads.outputs.set("thread-1", "no spec");
		expect(await draft("thread-1")).toEqual({
			state: DraftState.Failed,
			reason: "no json block in the reply",
			retry: true,
		});
	});

	it("fails without retry for a deleted or errored thread, with retry for an unknown one", async () => {
		const test = draftBoard();
		const trackerId = test.linked.id;
		const draft = (threadId: string) =>
			test.handlers.flowDraft({ trackerId, threadId });
		test.threads.infos.set("gone", { status: "idle", deleted: true });
		test.threads.infos.set("broken", { status: "error", deleted: false });

		expect(await draft("gone")).toMatchObject({
			state: DraftState.Failed,
			retry: false,
		});
		expect(await draft("broken")).toMatchObject({
			state: DraftState.Failed,
			retry: false,
		});
		expect(await draft("unknown")).toEqual({
			state: DraftState.Failed,
			reason: "thread not found: unknown",
			retry: true,
		});
		await expect(
			test.handlers.flowDraft({ trackerId: "nope", threadId: "gone" }),
		).rejects.toThrow("Gaffer: project nope not found");
	});

	it("stays Running while the engine starts, then reads the reply", async () => {
		const test = draftBoard();
		const trackerId = test.linked.id;
		test.threads.infos.set("ready", { status: "idle", deleted: false });
		test.threads.outputs.set("ready", reply(SECURITY_SPEC));
		test.state.up = false;
		const starting = await test.handlers.flowDraft({
			trackerId,
			threadId: "ready",
		});
		test.state.up = true;

		expect(starting).toEqual({ state: DraftState.Running, idle: false });
		expect(
			await test.handlers.flowDraft({ trackerId, threadId: "ready" }),
		).toMatchObject({
			state: DraftState.Done,
			draft: SECURITY_SPEC,
		});
	});
});
