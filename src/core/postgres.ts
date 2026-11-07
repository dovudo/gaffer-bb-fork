import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Postgres, PostgresConstructor, PostgresPlace } from "./types.js";

const PLUGIN_PLACE: PostgresPlace = {
	port: 54342,
	dataDir: path.join(tmpdir(), "gaffer-bb-pg"),
};

// The plugin's own Postgres by default; the data dir persists between runs.
export const startPostgres = async (
	Server: PostgresConstructor,
	place: PostgresPlace = PLUGIN_PLACE,
): Promise<Postgres> => {
	const server = new Server({
		databaseDir: place.dataDir,
		port: place.port,
		user: "postgres",
		password: "postgres",
		persistent: true,
		onLog: () => {},
	});

	if (!existsSync(path.join(place.dataDir, "PG_VERSION"))) {
		await server.initialise();
	}

	await server.start();

	return {
		databaseUrl: `postgres://postgres:postgres@127.0.0.1:${place.port}/postgres`,
		stop: () => server.stop(),
	};
};
