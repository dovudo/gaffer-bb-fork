import { checkAll } from "./check.js";
import type { WatchdogDeps, Watched } from "./types.js";

// The watchdog for tasks that hang in a stage where the machine works (ADR 0086). The projection's observer
// hands it every task on every pass (`task`, cheap: it only notes when a core counter moved); `pass` looks at
// them at most every `everyMs`, the first time one interval after the plugin started. A stuck task gets one
// nudge per stage visit; still stuck after it, it is parked for a person.
export const createWatchdog = (deps: WatchdogDeps) => {
	const moved = new Map<string, { counter: number; at: number | null }>();
	let seen: Watched[] = [];
	let checkedAt: number | null = null;

	return {
		task: (item: Watched) => {
			const before = moved.get(item.core.id);
			const changed =
				before !== undefined && before.counter !== item.core.counter;

			moved.set(item.core.id, {
				counter: item.core.counter,
				at: changed ? deps.now() : (before?.at ?? null),
			});
			seen.push(item);
		},
		pass: async () => {
			const list = seen;
			const now = deps.now();
			const present = new Set(list.map((item) => item.core.id));

			seen = [];

			for (const coreId of moved.keys()) {
				if (!present.has(coreId)) {
					moved.delete(coreId);
				}
			}

			if (
				checkedAt !== null &&
				now - checkedAt < (await deps.config()).everyMs
			) {
				return;
			}

			const first = checkedAt === null;

			checkedAt = now;

			if (!first) {
				await checkAll(deps, list, (coreId) => moved.get(coreId)?.at ?? null);
			}
		},
	};
};

export type Watchdog = ReturnType<typeof createWatchdog>;
