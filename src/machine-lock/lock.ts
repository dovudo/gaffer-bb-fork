import type { Holder, MachineLocks } from "./types.js";

type Waiter = { holder: Holder; start: () => void };
type Line = { holder: Holder | null; waiters: Waiter[] };

// One lock per machine, in memory, first come first served (ADR 0088). A restart forgets it: the replayed
// effects take it again, and the detached runner refuses a second live check on the machine (ADR 0089).
export const createMachineLocks = (): MachineLocks => {
	const lines = new Map<string, Line>();
	const lineOf = (machine: string) => {
		const found = lines.get(machine) ?? { holder: null, waiters: [] };

		lines.set(machine, found);

		return found;
	};
	const release = (machine: string) => {
		const line = lineOf(machine);
		const next = line.waiters.shift();

		line.holder = next?.holder ?? null;
		next?.start();
	};
	const take = (machine: string, holder: Holder, signal?: AbortSignal) =>
		new Promise<void>((resolve, reject) => {
			const line = lineOf(machine);

			if (!line.holder) {
				line.holder = holder;
				resolve();

				return;
			}

			const leave = () => {
				line.waiters = line.waiters.filter((item) => item !== waiter);
				reject(signal?.reason);
			};
			const waiter: Waiter = {
				holder,
				start: () => {
					signal?.removeEventListener("abort", leave);
					resolve();
				},
			};

			line.waiters.push(waiter);
			signal?.addEventListener("abort", leave, { once: true });
		});

	return {
		run: async (machine, holder, work, signal) => {
			if (signal?.aborted) {
				throw signal.reason;
			}

			await take(machine, holder, signal);

			try {
				return await work();
			} finally {
				release(machine);
			}
		},
		waitingOf: (taskId) => {
			for (const [machine, line] of lines) {
				if (
					line.holder &&
					line.waiters.some((item) => item.holder.taskId === taskId)
				) {
					return { machine, holder: line.holder };
				}
			}

			return null;
		},
		holderOf: (machine) => lines.get(machine)?.holder ?? null,
	};
};
