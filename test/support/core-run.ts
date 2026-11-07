import path from "node:path";
import {
	type Core,
	loadModules,
	type PostgresPlace,
	startPostgres,
} from "../../src/core/index.js";
import { isolatedPostgres } from "./postgres.js";
import type { IsolatedCore } from "./types.js";

// Starts Postgres on `place` (startPostgres(Server, place)) and the core loaded by `load`, which
// defines the board flow first, as the plugin's load does. Without `place` it allocates one with
// isolatedPostgres and owns it; with `place` the caller owns the dir, so a second core can reuse it.
export const startIsolatedCore = async (
	load: () => Promise<Core>,
	place?: PostgresPlace,
): Promise<IsolatedCore> => {
	const owned = place ? undefined : await isolatedPostgres();
	const where = place ?? owned?.place;

	if (!where) {
		throw new Error("no postgres place");
	}

	const { Postgres } = await loadModules(path.resolve("."));
	const core = await load();
	const postgres = await startPostgres(Postgres, where);
	const handle = await core
		.startCore({
			databaseUrl: postgres.databaseUrl,
			appName: "gaffer-bb-test",
			recoverEveryMs: null,
		})
		.catch(async (error: unknown) => {
			await postgres.stop();
			await owned?.remove();
			throw error;
		});

	return {
		core,
		place: where,
		stop: async () => {
			await handle.stop();
			await postgres.stop();
			await owned?.remove();
		},
	};
};
