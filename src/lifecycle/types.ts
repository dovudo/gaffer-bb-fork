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
	>;
	// Where bb's token totals come from; without it no tokens are counted and no budget is enforced.
	agents?: Pick<Threads, "tokens">;
	engine: () => Engine | null;
	warn: (message: string) => void;
};
