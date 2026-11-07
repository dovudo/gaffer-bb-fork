import { useMemo } from "react";
import { realTrackers } from "../../../src/ui/index.js";
import type { Rpc } from "../../shared/index.js";
import { useTrackers } from "../../shared/index.js";

/** Task keys in Markdown link only for known trackers. */
export const useTaskPrefixes = (rpc: Rpc, ownPrefix: string | undefined) => {
	const { trackers } = useTrackers(rpc);

	return useMemo(() => {
		const prefixes = new Set(
			realTrackers(trackers ?? []).map((tracker) => tracker.prefix),
		);

		if (ownPrefix) {
			prefixes.add(ownPrefix);
		}

		return [...prefixes];
	}, [trackers, ownPrefix]);
};
