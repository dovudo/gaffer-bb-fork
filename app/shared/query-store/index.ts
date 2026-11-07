import { emptySnapshot, publish } from "../query-entry/index.js";
import type { QueryStore, QueryStoreOptions } from "../query-types.js";
import { createEntries } from "./entries.js";
import { createRefresh } from "./refresh.js";
import { createTickets } from "./tickets.js";

// Query entries keyed by request; hooks must pass a stable subscribe.
export const createQueryStore = <Context, Value>(
	options: QueryStoreOptions<Context, Value>,
): QueryStore<Context, Value> => {
	const { map, entryFor, dropIfUnused } = createEntries(options);

	const load = (context: Context, key: string) => {
		const entry = entryFor(key);

		entry.context = context;
		entry.loop.request();
	};

	return {
		...createTickets(map),
		subscribe(key, listener) {
			const entry = entryFor(key);

			entry.subscribers.add(listener);

			return () => {
				entry.subscribers.delete(listener);
				dropIfUnused(key, entry);
			};
		},
		getSnapshot: (key) => map.get(key)?.snapshot ?? emptySnapshot(),
		load,
		...createRefresh(map, load),
		set(key, value) {
			const entry = map.get(key);

			if (entry) {
				publish(entry, { ...entry.snapshot, value });
			}
		},
		setError(key, error) {
			const entry = map.get(key);

			if (entry) {
				publish(entry, { ...entry.snapshot, error });
			}
		},
	};
};
