import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Core, PostgresConstructor } from "./types.js";

// bb bundles server.ts and cannot bundle DBOS, so these two are imported from the plugin's node_modules at run time.
export const loadModules = async (pluginDir: string) => {
	const require = createRequire(path.join(pluginDir, "package.json"));
	const core: Core = await import(
		pathToFileURL(require.resolve("gaffer")).href
	);
	const postgres: { default: PostgresConstructor } = await import(
		pathToFileURL(require.resolve("embedded-postgres")).href
	);

	return { core, Postgres: postgres.default };
};
