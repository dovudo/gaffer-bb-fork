import type { Core, PostgresPlace } from "../../src/core/index.js";

export type IsolatedCore = {
	core: Core;
	place: PostgresPlace;
	// Stops the core, then Postgres. Removes the data dir only when startIsolatedCore allocated the place.
	stop: () => Promise<void>;
};

// A place no installed plugin uses: a free port (net.createServer().listen(0), then closed)
// and a fresh fs.mkdtemp(tmpdir()/gaffer-bb-test-pg-) data dir.
export type IsolatedPostgres = {
	place: PostgresPlace;
	// Deletes the data dir; call after every core on this place has stopped.
	remove: () => Promise<void>;
};
