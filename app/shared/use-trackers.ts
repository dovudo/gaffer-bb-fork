import { useCallback, useEffect, useState } from "react";
import type { Tracker } from "../../src/board/ui.js";
import { messageOf } from "./fetch-loop.js";
import type { Rpc } from "./types/index.js";

// Trackers linked to a bb project; null until loaded.
export const useTrackers = (rpc: Rpc) => {
	const [trackers, setTrackers] = useState<Tracker[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [version, setVersion] = useState(0);

	// biome-ignore lint/correctness/useExhaustiveDependencies: version re-runs the fetch
	useEffect(() => {
		let active = true;

		rpc.call("projects", {}).then(
			(next) => active && setTrackers(next),
			(cause: unknown) => active && setError(messageOf(cause)),
		);

		return () => {
			active = false;
		};
	}, [rpc, version]);

	const reload = useCallback(() => setVersion((current) => current + 1), []);

	return { trackers, error, reload };
};
