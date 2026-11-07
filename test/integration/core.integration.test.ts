import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
	getRuntime,
	loadModules,
	runCore,
	startPostgres,
} from "../../src/core/index.js";
import { CoreStatus } from "../../src/core/types.js";
import { isolatedPostgres } from "../support/postgres.js";

const isolated = await isolatedPostgres();

afterAll(() => isolated.remove());

// Uses the real core on its own Postgres (a free port and a temporary data dir), so the installed plugin may run.
describe("real core", () => {
	it("starts postgres and the core, then stops them", async () => {
		const controller = new AbortController();
		const modules = await loadModules(path.resolve("."));
		const running = runCore(
			{
				load: async () => modules.core,
				startPostgres: () => startPostgres(modules.Postgres, isolated.place),
			},
			controller.signal,
		);

		await vi.waitFor(() => expect(getRuntime().status).toBe(CoreStatus.Ready), {
			timeout: 45_000,
			interval: 250,
		});

		controller.abort();
		await running;

		expect(getRuntime().status).toBe(CoreStatus.Stopped);
	}, 60_000);
});
