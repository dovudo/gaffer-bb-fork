import type { Preset, Store } from "../store/index.js";

// How the New task window and the task panel name a preset: the model it runs, then the preset (ADR 0092).
export const presetLabel = (
	preset: Pick<Preset, "name" | "providerId" | "modelId">,
) => `${preset.name} (${preset.providerId} · ${preset.modelId})`;

// The preset a new task is created with: none (the project's), or one that exists; else the refusal.
export const checkedPreset = (
	store: Pick<Store, "getPreset">,
	preset: string | undefined,
): string | undefined => {
	if (preset !== undefined && !store.getPreset(preset)) {
		throw new Error(
			`Gaffer: preset ${preset} does not exist; pick another model or the project's default`,
		);
	}

	return preset;
};

// The task's own model for its panel; null when it runs on the project's preset.
export const taskModelOf = (
	store: Pick<Store, "getPreset" | "taskPresetOverride">,
	taskId: string,
): string | null => {
	const name = store.taskPresetOverride(taskId);

	if (name === null) {
		return null;
	}

	const preset = store.getPreset(name);

	return preset ? presetLabel(preset) : `${name} (preset missing)`;
};
