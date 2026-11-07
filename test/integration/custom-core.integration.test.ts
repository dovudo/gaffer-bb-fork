import {
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type Engine, ensureCoreTask } from "../../src/engine/index.js";
import { openStore } from "../../src/store/test-db.js";
import { customEdit } from "../fixtures/custom-spec.js";
import { kanban } from "../fixtures/spec-helpers.js";
import { startPluginCore } from "../support/plugin-core.js";
import type { IsolatedCore } from "../support/types.js";

// Appends its step key to starts.txt beside the repo, so the test sees each run and its key.
const LINT = `import { appendFileSync } from "node:fs";
appendFileSync(process.env.GAFFER_REPO_PATH + "/../starts.txt", process.env.GAFFER_STEP_KEY + "\\n");
`;

const store = openStore();
const project = store.createProject({ prefix: "ABC", name: "Custom" });
let root = "";
let engine: Engine;
let run: IsolatedCore;

beforeAll(async () => {
	root = await realpath(
		await mkdtemp(path.join(tmpdir(), "gaffer-custom-core-")),
	);
	await mkdir(path.join(root, "repo/.gaffer/effects"), { recursive: true });
	await writeFile(path.join(root, "repo/.gaffer/effects/lint.mjs"), LINT);
	store.updateSettings(project.id, { repoPath: path.join(root, "repo") });
	store.addFlowVersion(project.id, JSON.stringify(customEdit(kanban())));
	({ engine, run } = await startPluginCore(store));
}, 120_000);

afterAll(async () => {
	await run?.stop();
	globalThis.gafferBbFlow = undefined;
	await rm(root, { recursive: true, force: true });
});

const settled = async (coreTaskId: string) => {
	await vi.waitFor(
		async () => {
			expect((await engine.core.getTask(coreTaskId))?.effectName).toBeNull();
		},
		{ timeout: 20_000, interval: 100 },
	);

	return engine.core.getTask(coreTaskId);
};

describe("a custom effect on a real core", () => {
	it("runs a stage's onEnter script once through DBOS and goes to pass", async () => {
		const task = store.createTask({ projectId: project.id, title: "lint me" });
		const coreTaskId = await ensureCoreTask(engine, task.id);

		await settled(coreTaskId);
		expect(await engine.core.call(coreTaskId, "toLint")).toMatchObject({
			ok: true,
		});
		await vi.waitFor(
			async () => {
				expect((await engine.core.getTask(coreTaskId))?.stageName).toBe(
					"review",
				);
			},
			{ timeout: 20_000, interval: 100 },
		);

		const starts = (await readFile(path.join(root, "starts.txt"), "utf8"))
			.trim()
			.split("\n");

		expect(await settled(coreTaskId)).toMatchObject({
			stageName: "review",
			lastError: null,
		});
		expect(starts).toHaveLength(1);
		expect(starts[0]).toMatch(/:custom: script lint$/u);
		expect(
			store.listComments(task.id).map((comment) => comment.body),
		).toContain("Gaffer: custom script lint passed");
	}, 60_000);
});
