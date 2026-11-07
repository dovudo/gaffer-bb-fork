import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import type { IsolatedPostgres } from "./types.js";

const freePort = () =>
	new Promise<number>((resolve, reject) => {
		const server = createServer();
		server.once("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			const port = typeof address === "object" && address ? address.port : 0;
			server.close(() => resolve(port));
		});
	});

export const isolatedPostgres = async (): Promise<IsolatedPostgres> => {
	const dataDir = await mkdtemp(path.join(tmpdir(), "gaffer-bb-test-pg-"));

	return {
		place: { port: await freePort(), dataDir },
		remove: () => rm(dataDir, { recursive: true, force: true }),
	};
};
