// What counts as waiting for the owner in the Focus view, and what a route without a view opens (ADR 0093).
import type { FocusGroups } from "./focus-order.js";
import { type StartRow, shownStarts } from "./focus-start.js";
import type { View } from "./types.js";

// The decisions and the start questions not put off.
export const focusWaiting = <Row extends StartRow>(
	groups: FocusGroups<Row>,
	snoozed: readonly string[],
) => groups.decide.length + shownStarts(groups.start, snoozed).length;

// A route without a view opens Focus while anything waits for the owner, else Board; a routed view stays.
export const defaultView = (waiting: number): View =>
	waiting > 0 ? "focus" : "board";
