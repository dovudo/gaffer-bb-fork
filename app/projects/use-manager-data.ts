import { useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { Tracker } from "../../src/board/ui.js";
import { type ProjectCounts, projectCounts } from "../../src/ui/index.js";
import { messageOf } from "../shared/index.js";

// What the Projects panel lists: every project, archived ones too, and the open and needs-you counts of the
// active ones (from the all-projects board). `refresh` fetches both again after a change.
export const useManagerData = () => {
	const rpc = useRpc<typeof rpcContract>();
	const [trackers, setTrackers] = useState<Tracker[] | null>(null);
	const [counts, setCounts] = useState<ProjectCounts>({});
	const [error, setError] = useState<string | null>(null);

	const refresh = useCallback(async () => {
		try {
			const [list, rows] = await Promise.all([
				rpc.call("projects", { includeArchived: true }),
				rpc.call("board", { trackerId: "all" }),
			]);

			setTrackers(list);
			setCounts(projectCounts(rows));
			setError(null);
		} catch (cause) {
			setError(messageOf(cause));
		}
	}, [rpc]);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	return { trackers, counts, error, refresh };
};
