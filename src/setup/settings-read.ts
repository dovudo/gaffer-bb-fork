import type { Settings } from "../settings/index.js";
import type { Store } from "../store/index.js";
import { settingsIssues } from "./settings-issues.js";
import type { SaveSettingsInput, SettingsIssue } from "./types-rpc.js";

// The settings, or null and the invalid row's issue.
export const loaded = (store: Store, trackerId: string) => {
	try {
		return { settings: store.getSettings(trackerId), issue: null };
	} catch (error) {
		const [issue = null] = settingsIssues(error);

		return { settings: null, issue };
	}
};

// The written settings, or the issues of a refused write.
export const savedSettings = (
	store: Store,
	input: SaveSettingsInput,
): { settings: Settings } | { issues: SettingsIssue[] } => {
	try {
		const reset = input.reset ?? false;

		return {
			settings: store.updateSettings(input.trackerId, input.patch, reset),
		};
	} catch (error) {
		return { issues: settingsIssues(error) };
	}
};
