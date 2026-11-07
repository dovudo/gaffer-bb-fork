import type { ProjectSettings } from "../../src/board/ui.js";
import type { LoadedSettings } from "../../src/ui/index.js";
import { createQueryStore, type Rpc } from "../shared/index.js";

export const settingsStore = createQueryStore<Rpc, ProjectSettings>({
	fetch: (rpc, trackerId) => rpc.call("projectSettings", { trackerId }),
});

// Shows the settings a write returned at once; the write's gaffer-changed refetches them too.
export const showSaved = (trackerId: string, settings: LoadedSettings) => {
	const shown = settingsStore.getSnapshot(trackerId).value;

	if (shown !== null) {
		settingsStore.set(trackerId, {
			...shown,
			configured: true,
			settings,
			issue: null,
		});
	}
};
