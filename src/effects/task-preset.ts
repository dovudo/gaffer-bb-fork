// What an agent stage starts with (ADR 0092): the task's own preset wins over the stage's preset and its model
// (the investigate model belongs to the project's preset, so it is not sent to another one); without it, the
// stage's choice as it was (ADR 0043), which falls back to the project's preset in spawnTarget.
export const stageChoice = (
	taskPreset: string | null,
	stage: { preset?: string | undefined; model?: string | undefined },
): { preset?: string; model?: string } => {
	if (taskPreset !== null) {
		return { preset: taskPreset };
	}

	return {
		...(stage.preset === undefined ? {} : { preset: stage.preset }),
		...(stage.model === undefined ? {} : { model: stage.model }),
	};
};
