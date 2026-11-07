import { createFetchLoop, messageOf } from "../fetch-loop.js";
import type { QueryStoreOptions } from "../query-types.js";
import { EMPTY, type Entry, publish } from "./snapshot.js";

export const createEntry = <Context, Value>(
	key: string,
	options: QueryStoreOptions<Context, Value>,
	onIdle: (entry: Entry<Context, Value>) => void,
) => {
	const entry: Entry<Context, Value> = {
		snapshot: EMPTY,
		subscribers: new Set(),
		context: null,
		loop: createFetchLoop<Value>({
			fetch: () => {
				if (entry.context === null) {
					throw new Error(`Query "${key}" has no context`);
				}

				return options.fetch(entry.context, key);
			},
			apply: (value) => {
				publish(entry, { value, error: null, notFound: false });
			},
			fail: (cause, current) => {
				if (!current) {
					return;
				}
				if (options.isNotFound?.(cause)) {
					publish(entry, { value: null, error: null, notFound: true });
				} else {
					publish(entry, { ...entry.snapshot, error: messageOf(cause) });
				}
			},
			idle: () => onIdle(entry),
		}),
	};

	return entry;
};
