import type { Engine } from "../engine/index.js";
import type { Store } from "../store/index.js";

export type Lifecycle = {
	store: Pick<
		Store,
		"getThread" | "setLiveStatus" | "getSettings" | "getTaskById"
	>;
	engine: () => Engine | null;
	warn: (message: string) => void;
};
