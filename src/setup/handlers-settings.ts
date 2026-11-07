import type { Store } from "../store/index.js";
import { loaded, savedSettings } from "./settings-read.js";
import type { SetupPorts } from "./types.js";
import type {
	ProjectSettings,
	SaveSettingsInput,
	SaveSettingsResult,
	TrackerInput,
} from "./types-rpc.js";

const requireProject = (store: Store, trackerId: string) => {
	if (!store.getProject(trackerId)) {
		throw new Error(`Gaffer: project ${trackerId} not found`);
	}
};

// Both check getProject first and throw `Gaffer: project <id> not found`; saveSettings calls changed()
// after a successful write (ADR 0028).
export const settingsHandlers = (ports: SetupPorts) => ({
	projectSettings: (input: TrackerInput): ProjectSettings => {
		const { store } = ports;
		requireProject(store, input.trackerId);

		return {
			configured: store.settingsConfigured(input.trackerId),
			...loaded(store, input.trackerId),
			presetNames: store.listPresets().map((preset) => preset.name),
		};
	},
	saveSettings: (input: SaveSettingsInput): SaveSettingsResult => {
		const { store } = ports;
		requireProject(store, input.trackerId);

		const saved = savedSettings(store, input);

		if ("issues" in saved) {
			return { ok: false, issues: saved.issues };
		}

		ports.changed();

		return { ok: true, settings: saved.settings };
	},
});
