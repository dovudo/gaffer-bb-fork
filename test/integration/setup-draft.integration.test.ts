import { afterEach, describe, expect, it } from "vitest";
import { boardHandlers } from "../../src/board/handlers.js";
import { DraftState } from "../../src/board/ui.js";
import { KANBAN_SPEC } from "../../src/spec/index.js";
import { versionedBoard } from "../fakes/versioned-board.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { SECURITY_SPEC } from "../fixtures/version-specs.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

describe("describe a flow, preview the draft and apply it", () => {
	it("drafts SECURITY_SPEC in a thread and applies it as version 2", async () => {
		current = createVersionedEngine();
		const { store } = current;
		const board = versionedBoard(current);
		const handlers = boardHandlers(board.ports);
		const linked = store.createProject({
			prefix: "SET",
			name: "Setup",
			bbProjectId: "bb-project-1",
		});
		const trackerId = linked.id;
		store.savePreset({
			name: "haiku-demo",
			providerId: "claude",
			modelId: "haiku",
			reasoningLevel: "low",
			permissionMode: "auto",
			environmentKind: "project-default",
			instructions: "",
		});

		expect(
			await handlers.setupApply({
				trackerId,
				spec: KANBAN_SPEC,
				baseVersion: null,
			}),
		).toMatchObject({ ok: true, version: 1 });
		expect(
			handlers.saveSettings({ trackerId, patch: { presetName: "haiku-demo" } })
				.ok,
		).toBe(true);
		expect(board.changes.count).toBe(1);

		const started = await handlers.describeFlow({
			trackerId,
			description: "add a security stage",
		});
		expect(started).toEqual({ threadId: "thread-1", path: "/repo/demo" });
		expect(board.threads.spawned[0]?.projectId).toBe("bb-project-1");

		board.threads.infos.set("thread-1", { status: "idle", deleted: false });
		board.threads.outputs.set(
			"thread-1",
			`\`\`\`json\n${JSON.stringify(SECURITY_SPEC)}\n\`\`\``,
		);
		const draft = await handlers.flowDraft({ trackerId, threadId: "thread-1" });
		expect(draft.state === DraftState.Done && draft.preview).toMatchObject({
			ok: true,
			baseVersion: 1,
			changes: expect.arrayContaining(["added stage security"]),
		});

		expect(
			await handlers.setupApply({
				trackerId,
				spec: SECURITY_SPEC,
				baseVersion: 1,
			}),
		).toMatchObject({ ok: true, version: 2 });
		expect(board.settles.count).toBe(2);
		expect(
			handlers.layout({ trackerId }).columns.map((column) => column.stage),
		).toContain("security");

		const created = await handlers.create({ tracker: trackerId, title: "New" });
		expect(store.taskFlowVersion(created.task.id)).toBe(
			store.latestFlowVersion(trackerId)?.id,
		);
	});
});
