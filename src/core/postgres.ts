import { existsSync, readdirSync, renameSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Postgres, PostgresConstructor, PostgresPlace } from "./types.js";

const PORT = 54342;

// Upstream kept the data under TMPDIR, which macOS purges of files not touched for days: a
// stopped engine came back to a data dir without PG_VERSION, its config and its WAL.
export const LEGACY_DATA_DIR = path.join(tmpdir(), "gaffer-bb-pg");

// The plugin's own Postgres: next to the plugin's SQLite store, so it lives as long as the store.
export const pluginPlace = (storeFile?: string): PostgresPlace => ({
	port: PORT,
	dataDir:
		storeFile && path.isAbsolute(storeFile)
			? path.join(path.dirname(storeFile), "postgres")
			: LEGACY_DATA_DIR,
});

const initialised = (dir: string) => existsSync(path.join(dir, "PG_VERSION"));

const nonEmpty = (dir: string) =>
	existsSync(dir) && readdirSync(dir).length > 0;

type Prepared = { dataDir: string; notes: string[] };

// Picks up a healthy legacy data dir once, and sets aside a data dir that lost PG_VERSION but kept
// files (initdb refuses a non-empty dir, so the engine would never start again). Nothing is deleted.
export const prepareDataDir = (
	dataDir: string,
	legacy: string = LEGACY_DATA_DIR,
	now: () => number = Date.now,
): Prepared => {
	const notes: string[] = [];

	if (dataDir !== legacy && !existsSync(dataDir) && initialised(legacy)) {
		try {
			renameSync(legacy, dataDir);
			notes.push(`moved the engine database from ${legacy} to ${dataDir}`);
		} catch (error) {
			notes.push(
				`kept the engine database in ${legacy}: ${error instanceof Error ? error.message : String(error)}`,
			);

			return { dataDir: legacy, notes };
		}
	}

	if (!initialised(dataDir) && nonEmpty(dataDir)) {
		const aside = `${dataDir}.broken-${now()}`;

		renameSync(dataDir, aside);
		notes.push(
			`the engine database in ${dataDir} had lost PG_VERSION; set it aside as ${aside} and started a new one`,
		);
	}

	return { dataDir, notes };
};

// A start that failed half way (a slow boot) may leave a server behind; it is stopped so the next try starts
// clean, and the start's error is thrown.
export const startOrStop = async (
	server: Pick<InstanceType<PostgresConstructor>, "start" | "stop">,
) => {
	try {
		await server.start();
	} catch (error) {
		await server.stop().catch(() => {});
		throw error;
	}
};

// The plugin's own Postgres by default; the data dir persists between runs.
export const startPostgres = async (
	Server: PostgresConstructor,
	place: PostgresPlace = pluginPlace(),
	warn: (message: string) => void = () => {},
): Promise<Postgres> => {
	const prepared = prepareDataDir(place.dataDir);

	for (const note of prepared.notes) {
		warn(note);
	}

	const server = new Server({
		databaseDir: prepared.dataDir,
		port: place.port,
		user: "postgres",
		password: "postgres",
		persistent: true,
		onLog: () => {},
	});

	if (!initialised(prepared.dataDir)) {
		await server.initialise();
	}

	await startOrStop(server);

	return {
		databaseUrl: `postgres://postgres:postgres@127.0.0.1:${place.port}/postgres`,
		stop: () => server.stop(),
	};
};
