// What a route without a view opens (ADR 0093): Focus while anything waits for the owner (queueCount of
// focusQueue), else Board; a routed view stays.
import type { View } from "./types.js";

export const defaultView = (waiting: number): View =>
	waiting > 0 ? "focus" : "board";
