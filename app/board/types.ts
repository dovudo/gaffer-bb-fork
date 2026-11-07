import type { DropRow } from "../../src/ui/index.js";
import type { DangerHandlers, StopTarget } from "../actions/index.js";

// The dragged card: its stage id, and its row's action targets and hidden effects, which the drop rules
// read (ADR 0022).
export interface Drag extends DropRow {
	key: string;
	from: string;
}

export type StopHandler = (
	key: string,
	to: StopTarget,
) => Promise<string | null>;

export type DangerFor = (key: string) => DangerHandlers;
