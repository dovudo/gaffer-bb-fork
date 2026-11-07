import { useRealtime, useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { createBoardStore } from "./board-store/index.js";

// The board of one tracker: its snapshot and the store whose methods change it. The store
// lives as long as the component, so the caller must remount it for another tracker (the
// page keys Board by tracker); a new tracker then gets a new store.
export const useBoard = (trackerId: string | null) => {
	const rpc = useRpc<typeof rpcContract>();
	const [store] = useState(() => createBoardStore(rpc, trackerId));
	const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);

	useEffect(() => {
		store.refetch();

		return () => store.dispose();
	}, [store]);

	useRealtime("gaffer-changed", store.changed);

	return { ...snapshot, store };
};
