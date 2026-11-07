import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect } from "react";
import type { Tracker } from "../../../src/board/ui.js";
import {
	needsCanonical,
	parseRoute,
	pickTracker,
	routePath,
	type View,
} from "../../../src/ui/index.js";
import { PANEL_PATH } from "../links.js";
import { useLastView } from "./last-view.js";

// Navigates to a location; `replace` rewrites the current history entry.
export type Go = (
	trackerId: string,
	view: View,
	taskKey: string | null,
	replace?: boolean,
) => void;

// The location in `subPath`, its tracker once `trackers` loaded, and the view (the last one
// picked for a bare route).
export const useRoute = (
	subPath: string,
	trackers: readonly Tracker[] | null,
) => {
	const navigate = useBbNavigate();
	const route = parseRoute(subPath);
	const tracker = trackers === null ? null : pickTracker(trackers, route);
	const view = useLastView(route.view);

	const go = useCallback<Go>(
		(trackerId, nextView, taskKey, replace = false) =>
			navigate.toPluginPanel(PANEL_PATH, {
				subPath: routePath(trackerId, nextView, taskKey),
				replace,
			}),
		[navigate],
	);

	// Canonicalise a partial route (empty, or a bare `task/<KEY>`) once a tracker is known.
	const { trackerId, view: routedView, taskKey } = route;

	useEffect(() => {
		const current = { trackerId, view: routedView, taskKey };

		if (tracker !== null && needsCanonical(current, tracker)) {
			go(tracker.id, view, taskKey, true);
		}
	}, [tracker, trackerId, routedView, taskKey, view, go]);

	return { route, tracker, view, go };
};
