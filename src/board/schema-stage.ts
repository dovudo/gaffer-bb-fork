import { z } from "zod";
import { DragRule } from "../spec/index.js";
import { layoutAction } from "./schema-layout.js";

// From each task's pin; `hiddenEffects`: effects whose hard-coded controls stay hidden (ADR 0024).
// `missingStages`: kanban stage ids the pin lacks; no drop into one is offered (ADR 0022).
export const rowStageFields = z.object({
	stage: z.string(),
	actions: z.array(layoutAction),
	hiddenEffects: z.array(z.string()),
	missingStages: z.array(z.string()),
	// A person is expected to act in the stage, by the task's pin (ADR 0048): "Нужно вам".
	attention: z.boolean(),
});

// The detail also carries the stage's column title, icon and drag rule (ADR 0022).
export const detailStageFields = z.object({
	stage: z.string(),
	stageTitle: z.string(),
	stageIcon: z.string(),
	stageDrag: z.enum(DragRule),
	actions: z.array(layoutAction),
	hiddenEffects: z.array(z.string()),
});

export type RowStageFields = z.infer<typeof rowStageFields>;
export type DetailStageFields = z.infer<typeof detailStageFields>;
