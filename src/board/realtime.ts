import { setTimeout as sleep } from "node:timers/promises";

// Reloads open boards. The engine also publishes it and "gaffer-task-status" (toasts) from its projection.
export const CHANGED_CHANNEL = "gaffer-changed";

export type BoardWatch = {
	mark: () => string;
	publish: (channel: string, payload: unknown) => void;
	warn: (message: string) => void;
	intervalMs: number;
};

// `changed` and `settled` keep the watcher's last mark current, so a write is announced once.
export const boardRealtime = (watch: BoardWatch) => {
	let last: string | null = null;

	const read = () => {
		try {
			return watch.mark();
		} catch (error) {
			watch.warn(`board mark: ${String(error)}`);

			return null;
		}
	};
	const settled = () => {
		last = read() ?? last;
	};
	const changed = () => {
		watch.publish(CHANGED_CHANNEL, {});
		settled();
	};

	// Publishes once per change of the mark, checked every interval until the signal aborts.
	const run = async (signal: AbortSignal) => {
		settled();

		while (!signal.aborted) {
			await sleep(watch.intervalMs, undefined, { signal }).catch(() => {});

			const next = read();

			if (!signal.aborted && next !== null && next !== last) {
				changed();
			}
		}
	};

	return { changed, settled, run };
};
