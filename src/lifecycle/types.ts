import type { Engine } from "../engine/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

export type Lifecycle = {
	store: Pick<
		Store,
		| "getThread"
		| "setLiveStatus"
		| "recordThreadTokens"
		| "getSettings"
		| "getTaskById"
		| "takeReply"
		| "addComment"
		| "listComments"
	>;
	// Where bb's token totals come from; without it no tokens are counted and no budget is enforced.
	// `output` reads the answer copied to the task after a person's comment (reply.ts).
	agents?: Pick<Threads, "tokens"> & Partial<Pick<Threads, "output" | "stop">>;
	// Realtime publish: reloads open boards and announces the copied answer.
	publish?: (channel: string, payload: unknown) => void;
	engine: () => Engine | null;
	warn: (message: string) => void;
};
