import { LaneId } from "./lane-table.js";
import type { CollapsedMap } from "./types-layout.js";

// Keys the stage-based board stored under 'collapsedColumns' that name the same thing as a lane. Every other
// old key (a stage id, a kanban Column value that has no lane of its own) is ignored.
const LEGACY_KEYS: Readonly<Record<string, LaneId>> = {
	backlog: LaneId.Backlog,
	todo: LaneId.Start,
	needsHuman: LaneId.NeedsYou,
	done: LaneId.Done,
	canceled: LaneId.Canceled,
};

// The stored choice of a lane: its own key, else the old key of the same name, else undefined. Own keys
// only (Object.hasOwn), so a stored `constructor` is not a choice.
export const laneCollapsedPref = (
	pref: CollapsedMap,
	lane: LaneId,
): boolean | undefined => {
	if (Object.hasOwn(pref, lane)) {
		return pref[lane];
	}

	const legacy = Object.entries(LEGACY_KEYS).find(([, id]) => id === lane)?.[0];

	return legacy !== undefined && Object.hasOwn(pref, legacy)
		? pref[legacy]
		: undefined;
};

// The map to store after a toggle: every lane's choice (old keys migrated) under its lane key and nothing
// else, so the old stage keys are dropped on the first change.
export const toggledCollapsed = (
	pref: CollapsedMap,
	lane: LaneId,
	collapsed: boolean,
): CollapsedMap => ({
	...Object.fromEntries(
		Object.values(LaneId).flatMap((id) => {
			const choice = laneCollapsedPref(pref, id);

			return choice === undefined ? [] : [[id, choice]];
		}),
	),
	[lane]: collapsed,
});
