import { setTimeout as sleep } from "node:timers/promises";
import { createProjection } from "./projection.js";
import type { Engine } from "./types.js";

export type Watch = {
	isReady: () => boolean;
	build: () => Promise<Engine>;
	onEngine: (engine: Engine | null) => void;
	onError: (error: unknown) => void;
	intervalMs: number;
};

// Waits for the core, then runs the projection pass every interval until the signal aborts.
export const watchEngine = async (watch: Watch, signal: AbortSignal) => {
	while (!signal.aborted && !watch.isReady()) {
		await sleep(watch.intervalMs, undefined, { signal }).catch(() => {});
	}

	if (signal.aborted) {
		return;
	}

	let engine: Engine | null = null;

	while (!signal.aborted && !engine) {
		engine = await watch.build().catch((error: unknown) => {
			watch.onError(error);

			return null;
		});

		if (!engine) {
			await sleep(watch.intervalMs, undefined, { signal }).catch(() => {});
		}
	}

	if (!engine) {
		return;
	}

	const pass = createProjection(engine);
	watch.onEngine(engine);

	while (!signal.aborted) {
		if (watch.isReady()) {
			await pass().catch(watch.onError);
		}

		await sleep(watch.intervalMs, undefined, { signal }).catch(() => {});
	}

	watch.onEngine(null);
};
