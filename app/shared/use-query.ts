import { useRealtime, useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { emptySnapshot } from "./query-entry/index.js";
import type { QuerySnapshot, QueryStore } from "./query-types.js";
import type { Rpc } from "./types/index.js";

const noSubscription = () => () => {};

// The live snapshot of `key` in `store`; a null key fetches nothing and stays empty.
// `live: false` loads only on mount and key change, for values gaffer-changed does not cover.
export const useQuery = <Value>(
	store: QueryStore<Rpc, Value>,
	key: string | null,
	options?: { live?: boolean },
): QuerySnapshot<Value> => {
	const rpc = useRpc<typeof rpcContract>();
	const live = options?.live ?? true;
	// Stable per key: a new subscribe each render would resubscribe and could drop the entry.
	const subscribe = useCallback(
		(listener: () => void) =>
			key === null ? noSubscription() : store.subscribe(key, listener),
		[store, key],
	);
	const getSnapshot = useCallback(
		() => (key === null ? emptySnapshot<Value>() : store.getSnapshot(key)),
		[store, key],
	);
	const snapshot = useSyncExternalStore(subscribe, getSnapshot);

	useEffect(() => {
		if (key !== null) {
			store.load(rpc, key);
		}
	}, [rpc, store, key]);

	useRealtime("gaffer-changed", () => {
		if (live) {
			store.changed(rpc);
		}
	});

	return snapshot;
};
