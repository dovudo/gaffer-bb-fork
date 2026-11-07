import { columnOfStageId } from "../board/ui.js";
import type { CollapsedMap } from "./types-layout.js";

// A stored 'collapsedColumns' map: a plain object whose every own value is a boolean. Anything else is
// dropped, so a malformed entry falls back to the default {} (ADR 0022).
export const isCollapsedMap = (value: unknown): value is CollapsedMap =>
	typeof value === "object" &&
	value !== null &&
	!Array.isArray(value) &&
	Object.values(value).every((entry) => typeof entry === "boolean");

// The map key of a stage: kanbanColumnOf(stage) ?? stage, so kanban stages keep their Column-value keys
// ('needsHuman') and stored choices survive; a custom stage uses its stage id.
export const collapseKey = (stage: string): string =>
	columnOfStageId(stage) ?? stage;

// The stored choice for the stage, read as an own key (Object.hasOwn), so a stage named `constructor`
// or `toString` is undefined unless the user picked it.
export const collapsedPref = (
	pref: CollapsedMap,
	stage: string,
): boolean | undefined => {
	const key = collapseKey(stage);

	return Object.hasOwn(pref, key) ? pref[key] : undefined;
};
