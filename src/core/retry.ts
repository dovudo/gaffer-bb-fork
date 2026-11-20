import { setTimeout as sleep } from "node:timers/promises";
import { runCore } from "./start.js";
import { setRuntime } from "./state.js";
import { CoreStatus, type CoreSteps } from "./types.js";

// Pauses after the first, second and third failed start; every later one waits RETRY_EVERY_MS.
export const RETRY_DELAYS_MS = [5_000, 15_000, 45_000];
export const RETRY_EVERY_MS = 2 * 60_000;

export const retryDelay = (failures: number) =>
	RETRY_DELAYS_MS[failures - 1] ?? RETRY_EVERY_MS;

export type RetryClock = {
	now: () => number;
	sleep: (ms: number, signal: AbortSignal) => Promise<void>;
};

const realClock: RetryClock = {
	now: Date.now,
	sleep: (ms, signal) => sleep(ms, undefined, { signal }).catch(() => {}),
};

// A start that fails (after a reboot the embedded Postgres may not take connections in time) is tried again
// after a growing pause until it works or the plugin stops. Each try starts Postgres anew: a failed try has
// stopped it. The status says the failure, when the next try is and which one it is.
export const runCoreRetrying = async (
	steps: CoreSteps,
	signal: AbortSignal,
	clock: RetryClock = realClock,
) => {
	for (let failures = 1; !signal.aborted; failures++) {
		const failed = await runCore(steps, signal, failures);

		if (failed === null || signal.aborted) {
			return;
		}

		const delay = retryDelay(failures);
		const next = clock.now() + delay;
		const at = new Date(next).toISOString();

		setRuntime(
			CoreStatus.Failed,
			`${failed}; retrying at ${at} (retry ${failures})`,
			{ attempt: failures + 1, at: next },
		);
		await clock.sleep(delay, signal);
	}
};
