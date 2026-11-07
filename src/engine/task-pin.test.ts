import { afterEach, describe, expect, it } from "vitest";
import type { VersionedEngine } from "../../test/fakes/types.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion, idleTaskIn } from "../../test/fakes/versioned-tasks.js";
import { SECURITY_SPEC } from "../../test/fixtures/version-specs.js";
import { pinResolver, taskPinned } from "./task-pin.js";

let current: VersionedEngine | undefined;

afterEach(() => current?.reset());

describe("taskPinned", () => {
	it("prefers the core task's pin over the store's", async () => {
		current = createVersionedEngine();
		const { engine, store } = current;
		const { task, coreTaskId } = await idleTaskIn(current, "backlog");
		const version = addVersion(current, SECURITY_SPEC);
		store.setTaskFlowVersion(task.id, version.id);
		const core = await engine.core.getTask(coreTaskId);
		const resolver = pinResolver(store, engine);

		expect(taskPinned(store, resolver, task, core)).toMatchObject({
			ok: true,
			pin: null,
		});
		expect(taskPinned(store, resolver, task)).toMatchObject({
			ok: true,
			pin: version.id,
			version: 1,
		});
	});

	it("uses the engine's resolver, else one over the store", () => {
		current = createVersionedEngine();
		const { engine, store } = current;

		expect(pinResolver(store, engine)).toBe(engine.versions.pinned);
		expect(pinResolver(store, null).ofVersion(null)).toMatchObject({
			ok: true,
			version: null,
		});
	});
});
