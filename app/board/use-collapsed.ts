import {
	type CollapsedMap,
	isCollapsedMap,
	LaneId,
	laneCollapsedPref,
	toggledCollapsed,
} from "../../src/ui/index.js";
import { usePersistentState } from "../shared/index.js";

// Which lanes are collapsed; the choice is kept per lane id under 'collapsedColumns' (laneCollapsedPref reads
// it, old stage keys are migrated or ignored). An empty Working lane starts collapsed until the user picks
// otherwise.
export const useCollapsed = (
	isEmpty: (lane: LaneId) => boolean,
): {
	isCollapsed: (lane: LaneId) => boolean;
	toggle: (lane: LaneId) => void;
} => {
	const [pref, setPref] = usePersistentState<CollapsedMap>(
		"collapsedColumns",
		{},
		isCollapsedMap,
	);
	const isCollapsed = (lane: LaneId) =>
		laneCollapsedPref(pref, lane) ?? (lane === LaneId.Working && isEmpty(lane));
	const toggle = (lane: LaneId) =>
		setPref((current) => toggledCollapsed(current, lane, !isCollapsed(lane)));

	return { isCollapsed, toggle };
};
