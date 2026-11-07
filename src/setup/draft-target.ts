import type { Store } from "../store/index.js";
import { settingsOf } from "./draft-settings.js";
import type { DraftTarget } from "./types.js";

// Reasons, in order: `project <id> not found` (getProject is checked first), `settings are invalid; open
// Settings and reset them (<message>)`, not configured, no presetName, preset missing, not linked to a bb
// project (ADR 0027). setupState throws for an unknown project first, so describeBlocked gets only the
// last five.
export const localTarget = (store: Store, trackerId: string): DraftTarget => {
	const project = store.getProject(trackerId);

	if (!project) {
		return { reason: `project ${trackerId} not found` };
	}

	const read = settingsOf(store, trackerId);

	if ("reason" in read) {
		return { reason: read.reason };
	}

	const { settings } = read;

	if (!store.settingsConfigured(trackerId)) {
		return {
			reason: "settings are not configured; open Settings and save them",
		};
	}

	if (!settings.presetName) {
		return { reason: "no agent preset is set; choose one in Settings" };
	}

	const preset = store.getPreset(settings.presetName);

	if (!preset) {
		return { reason: `preset ${settings.presetName} does not exist` };
	}

	if (!project.bbProjectId) {
		return {
			reason: `project ${project.prefix} is not linked to a bb project`,
		};
	}

	return {
		prefix: project.prefix,
		settings,
		preset,
		bbProjectId: project.bbProjectId,
	};
};
