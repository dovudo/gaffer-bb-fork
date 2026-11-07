import type { PluginCliContext, PluginCliResult } from "@get-bb/plugin-sdk";
import type Database from "better-sqlite3";
import type { Engine } from "../../src/engine/index.js";
import type { Project, Store } from "../../src/store/index.js";
import type { createFakeCore } from "./core.js";

// Runs before the fake core checks a call; interleaving and fault tests change or fail the task here.
export type BeforeCall = (
	taskId: string,
	effectName: string,
) => Promise<void> | void;

export type VersionedEngine = {
	engine: Engine;
	fake: ReturnType<typeof createFakeCore>;
	db: Database.Database;
	store: Store;
	project: Project;
	// host.warn lines from registration and reconciliation.
	warnings: string[];
	addTask: (title: string) => ReturnType<Store["createTask"]>;
	// Deletes globalThis.gafferBbFlow and globalThis.gafferBbRegistrar, which defineFlow and setRegistrar
	// leave for the whole vitest worker. Call it in afterEach; a restart scenario that deliberately reuses
	// the registered flow calls it only after its second engine.
	reset: () => void;
};

// createVersionedCli: the VersionedEngine plus the CLI over it (see versioned-cli.ts).
export type VersionedCli = VersionedEngine & {
	run: (argv: string[], ctx?: PluginCliContext) => Promise<PluginCliResult>;
	json: (
		argv: string[],
		ctx?: PluginCliContext,
	) => Promise<{ exitCode: number; body: unknown }>;
	changes: number[];
	published: { channel: string; payload: unknown }[];
	files: Record<string, string>;
};
