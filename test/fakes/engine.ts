import type { Engine } from "../../src/engine/index.js";
import { FLOW_NAME } from "../../src/flow/index.js";
import { KANBAN_SPEC, stagesOf } from "../../src/spec/index.js";
import { openDatabase, openStore } from "../../src/store/test-db.js";
import { pinnedSpecs, serialized } from "../../src/versions/index.js";
import { createFakeCore } from "./core.js";

export const createTestEngine = () => {
	const fake = createFakeCore();
	const db = openDatabase();
	const store = openStore(db);
	const published: { channel: string; payload: unknown }[] = [];
	const errors: unknown[] = [];
	const engine: Engine = {
		core: fake.core,
		flow: { name: FLOW_NAME, effects: {}, stages: stagesOf(KANBAN_SPEC) },
		store,
		// A private serializer and no registry: kanban-only cases. Tests of apply, migrate, repin, displace or
		// the gate under versions use createVersionedEngine (KANBAN_SPEC's stages have no repin/displace; refresh is a no-op).
		versions: {
			pinned: pinnedSpecs(store),
			serialize: serialized(),
			refresh: () => {},
		},
		publish: (channel, payload) => published.push({ channel, payload }),
		onError: (error) => errors.push(error),
	};
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const addTask = (title: string) =>
		store.createTask({ projectId: project.id, title });

	return { engine, fake, db, store, published, errors, addTask };
};
