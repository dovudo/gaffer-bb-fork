import { createEntry, type Entry } from "../query-entry/index.js";
import type { QueryStoreOptions } from "../query-types.js";

// The entries keyed by request. An entry is dropped when its last subscriber leaves and
// no fetch runs, so a key nobody watches costs nothing.
export const createEntries = <Context, Value>(
	options: QueryStoreOptions<Context, Value>,
) => {
	const map = new Map<string, Entry<Context, Value>>();

	const dropIfUnused = (key: string, entry: Entry<Context, Value>) => {
		if (
			entry.subscribers.size === 0 &&
			!entry.loop.fetching &&
			map.get(key) === entry
		) {
			map.delete(key);
		}
	};

	const entryFor = (key: string) => {
		const existing = map.get(key);

		if (existing) {
			return existing;
		}

		const entry = createEntry(key, options, (idle) => dropIfUnused(key, idle));

		map.set(key, entry);

		return entry;
	};

	return { map, entryFor, dropIfUnused };
};
