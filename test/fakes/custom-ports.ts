import type { BlockKind, BlockParams } from "../../src/blocks/index.js";
import type { Ports } from "../../src/effects/index.js";
import type { ScriptResult } from "../../src/script/index.js";
import { openStore } from "../../src/store/test-db.js";
import { fakePorts } from "./ports.js";
import { fakeScripts } from "./scripts.js";

export const LINT: BlockParams[BlockKind.Custom] = {
	script: "lint",
	timeoutSeconds: 600,
	pass: "review",
	fail: "building",
};

// Ports over an in-memory store with task ABC-1, whose id is `taskId`.
export const customPorts = (
	results: ScriptResult[] = [],
	missing: string[] = [],
	overrides: Partial<Ports> = {},
) => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Abc" });
	const task = store.createTask({ projectId: project.id, title: "one" });
	const { scripts, requests } = fakeScripts(results, missing);
	const ports = fakePorts({ store, scripts, ...overrides });

	return { ports, requests, taskId: task.id };
};
