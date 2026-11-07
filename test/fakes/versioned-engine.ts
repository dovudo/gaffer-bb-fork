import type Database from "better-sqlite3";
import type { Ports } from "../../src/effects/index.js";
import type { Engine } from "../../src/engine/index.js";
import { registration } from "../../src/engine/register.js";
import { refreshCurrent, setRegistrar } from "../../src/engine/registrar.js";
import { defineFlow } from "../../src/flow/index.js";
import { openDatabase, openStore } from "../../src/store/test-db.js";
import { pinnedSpecs, serialized } from "../../src/versions/index.js";
import { createFakeCore } from "./core.js";
import { fakePorts } from "./ports.js";
import type { VersionedEngine } from "./types.js";

// Shared setup for every test of apply, migrate, repin, displace or the gate under versions, beside src and
// in test/integration (createTestEngine stays for kanban-only cases): a fake core,
// a store over `db` (a fresh in-memory one by default; pass the old handle to model a restart), a private
// serializer, a registrar over fake ports (with `ports` on top), and the flow registered from registration(). Reuses `fake` when
// given, so a restart keeps the core's tasks. It does not run reconcileAll; a restart scenario calls it as build does.
// Globals persist across tests: see VersionedEngine.reset.
export const createVersionedEngine = (options?: {
	db?: Database.Database;
	fake?: ReturnType<typeof createFakeCore>;
	ports?: Partial<Ports>;
}): VersionedEngine => {
	const fake = options?.fake ?? createFakeCore();
	const db = options?.db ?? openDatabase();
	const store = openStore(db);
	const warnings: string[] = [];
	const warn = (message: string) => warnings.push(message);
	const pinned = pinnedSpecs(store);
	const registrar = () =>
		registration(fakePorts({ store, ...options?.ports }), pinned, warn);
	setRegistrar(registrar);
	const { stages, effects } = registrar();
	const engine: Engine = {
		core: fake.core,
		flow: defineFlow({ flow: (definition) => definition }, stages, effects),
		store,
		versions: { pinned, serialize: serialized(), refresh: refreshCurrent },
		publish: () => {},
		onError: (error) => warn(String(error)),
	};
	const project =
		store.listProjects()[0] ??
		store.createProject({ prefix: "ABC", name: "Demo" });

	return {
		engine,
		fake,
		db,
		store,
		project,
		warnings,
		addTask: (title) => store.createTask({ projectId: project.id, title }),
		reset: () => {
			globalThis.gafferBbFlow = undefined;
			globalThis.gafferBbRegistrar = undefined;
		},
	};
};
