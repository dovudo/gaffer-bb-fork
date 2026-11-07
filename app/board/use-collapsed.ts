import {
	type CollapsedMap,
	collapsedPref,
	collapseKey,
	isCollapsedMap,
	isMachineIn,
} from "../../src/ui/index.js";
import { useBoardLayout, usePersistentState } from "../shared/index.js";

// Which stage columns are collapsed; the choice is kept per column under collapseKey(stage), read through
// collapsedPref. Empty machine columns (isMachineIn over useBoardLayout) start collapsed until the user
// picks otherwise.
export const useCollapsed = (
	isEmpty: (stage: string) => boolean,
): {
	isCollapsed: (stage: string) => boolean;
	toggle: (stage: string) => void;
} => {
	const layout = useBoardLayout();
	const [pref, setPref] = usePersistentState<CollapsedMap>(
		"collapsedColumns",
		{},
		isCollapsedMap,
	);
	const isCollapsed = (stage: string) =>
		collapsedPref(pref, stage) ??
		(isMachineIn(layout, stage) && isEmpty(stage));
	const toggle = (stage: string) =>
		setPref((current) => ({
			...current,
			[collapseKey(stage)]: !isCollapsed(stage),
		}));

	return { isCollapsed, toggle };
};
