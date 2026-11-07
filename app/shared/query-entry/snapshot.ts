import type { FetchLoop, QuerySnapshot } from "../query-types.js";

export const EMPTY: QuerySnapshot<never> = {
	value: null,
	error: null,
	notFound: false,
};

// The snapshot of a key with no entry, and of a null key in useQuery.
export const emptySnapshot = <Value>(): QuerySnapshot<Value> => EMPTY;

export interface Entry<Context, Value> {
	snapshot: QuerySnapshot<Value>;
	subscribers: Set<() => void>;
	loop: FetchLoop;
	context: Context | null;
}

export const publish = <Context, Value>(
	entry: Entry<Context, Value>,
	snapshot: QuerySnapshot<Value>,
) => {
	entry.snapshot = snapshot;

	for (const notify of [...entry.subscribers]) {
		notify();
	}
};
