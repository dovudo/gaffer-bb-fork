import type { Settings } from "../settings/index.js";
import { isInvalidSettings, type Store } from "../store/index.js";

// The settings, or the invalid-row reason; other errors pass through.
export const settingsOf = (
	store: Store,
	trackerId: string,
): { settings: Settings } | { reason: string } => {
	try {
		return { settings: store.getSettings(trackerId) };
	} catch (error) {
		if (!isInvalidSettings(error) || !(error instanceof Error)) {
			throw error;
		}

		return {
			reason: `settings are invalid; open Settings and reset them (${error.message})`,
		};
	}
};
