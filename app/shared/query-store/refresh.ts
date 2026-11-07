import type { Entry } from "../query-entry/index.js";

// Refreshes the entries somebody watches. `changed` is a `gaffer-changed` event: the first
// call in a task schedules one refresh and the rest of the burst joins it.
export const createRefresh = <Context, Value>(
	entries: Map<string, Entry<Context, Value>>,
	load: (context: Context, key: string) => void,
) => {
	let refreshPending = false;

	const refreshSubscribed = (context: Context) => {
		for (const [key, entry] of entries) {
			if (entry.subscribers.size > 0) {
				load(context, key);
			}
		}
	};

	const changed = (context: Context) => {
		if (refreshPending) {
			return;
		}

		refreshPending = true;
		queueMicrotask(() => {
			refreshPending = false;
			refreshSubscribed(context);
		});
	};

	return { refreshSubscribed, changed };
};
