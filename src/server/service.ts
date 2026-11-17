import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { Core } from "../core/index.js";
import { isReady, runCoreRetrying, startPostgres } from "../core/index.js";
import { type Engine, watchEngine } from "../engine/index.js";

export const PASS_INTERVAL_MS = 1000;

type Service = {
	load: () => Promise<Core>;
	postgres: () => Promise<Parameters<typeof startPostgres>[0]>;
	// Where the engine's Postgres keeps its data.
	place: Parameters<typeof startPostgres>[1];
	build: () => Promise<Engine>;
	onEngine: (engine: Engine | null) => void;
	watchBoard: (signal: AbortSignal) => Promise<void>;
	started: (signal: AbortSignal) => void;
};

// The background service: the core, the engine's projection pass and the board watcher.
export const registerService = (bb: BbPluginApi, service: Service) => {
	bb.background.service("core", {
		start: (signal) => {
			service.started(signal);

			return Promise.all([
				runCoreRetrying(
					{
						load: service.load,
						startPostgres: async () =>
							startPostgres(
								await service.postgres(),
								service.place,
								(message) => bb.log.warn(`postgres: ${message}`),
							),
					},
					signal,
				),
				service.watchBoard(signal),
				watchEngine(
					{
						isReady,
						build: service.build,
						onEngine: service.onEngine,
						onError: (error) => bb.log.warn(`engine: ${String(error)}`),
						intervalMs: PASS_INTERVAL_MS,
					},
					signal,
				),
			]).then(() => {});
		},
	});
};
