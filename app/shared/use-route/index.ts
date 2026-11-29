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

// Navigates to a location; `replace` rewrites the current history entry.
export type Go = (
	trackerId: string,
	view: View,
	taskKey: string | null,
	replace?: boolean,
) => void;

// What a route without a view shows until the page picks Focus or Board by what waits (useDefaultView, ADR 0091).
const PENDING_VIEW: View = "focus";

// The location in `subPath`, its tracker once `trackers` loaded, and the view (Focus for a bare route until the
// page picks).
export const useRoute = (
	subPath: string,
	trackers: readonly Tracker[] | null,
) => {
	const navigate = useBbNavigate();
	const route = parseRoute(subPath);
	const tracker = trackers === null ? null : pickTracker(trackers, route);
	const view = route.view ?? PENDING_VIEW;

	const go = useCallback<Go>(
		(trackerId, nextView, taskKey, replace = false) =>
			navigate.toPluginPanel(PANEL_PATH, {
				subPath: routePath(trackerId, nextView, taskKey),
				replace,
			}),
		[navigate],
	);

	// Canonicalise a route with a view but another tracker once a tracker is known; a route without a view is
	// canonicalised by the page once its rows say what waits (useDefaultView).
	const { trackerId, view: routedView, taskKey } = route;

	useEffect(() => {
		const current = { trackerId, view: routedView, taskKey };

		if (
			tracker !== null &&
			routedView !== null &&
			needsCanonical(current, tracker)
		) {
			go(tracker.id, view, taskKey, true);
		}
	}, [tracker, trackerId, routedView, taskKey, view, go]);

	return { route, tracker, view, go };
};
