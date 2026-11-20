import type { SyncCounts } from "./pass.js";
import type { Failure } from "./types.js";

export const LAST_SYNC = "sync:linear:last";

// The last sync with Linear, kept in plugin KV: when, what it found, or why it failed.
export type SyncRecord = {
	at: number;
	counts: SyncCounts | null;
	failure: Failure | null;
};
