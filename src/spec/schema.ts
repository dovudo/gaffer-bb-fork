import { z } from "zod";
import { blockRef } from "../blocks/index.js";
import { Tone } from "../flow/index.js";
import { DragRule } from "./drag.js";

export const STAGE_ID_RULE =
	"stage id must start with a lowercase letter and use only a-z, 0-9 and _";
export const EFFECT_NAME_RULE =
	"effect name must start with a lowercase letter and use only letters and digits";

// Used as record keys and wherever a spec names a stage or an effect.
export const stageId = z
	.string()
	.regex(/^[a-z][a-z0-9_]*$/, { message: STAGE_ID_RULE });
export const effectName = z
	.string()
	.regex(/^[a-z][A-Za-z0-9]*$/, { message: EFFECT_NAME_RULE });

// `attention` says a person is expected to act in the stage; without it the stage's actions decide
// (src/spec/roles.ts, ADR 0048).
export const specStage = z.strictObject({
	onEnter: effectName.optional(),
	actions: z.array(effectName),
	attention: z.boolean().optional(),
});

// A block reference plus how a person sees it; no tone means secondary.
export const specEffect = z.strictObject({
	...blockRef.shape,
	label: z.string().min(1),
	tone: z.enum(Tone).optional(),
});

// Icons are lucide names, only checked to be non-empty. Missing drag/drop resolve through columnRules.
export const specColumn = z.strictObject({
	stage: stageId,
	title: z.string().min(1),
	icon: z.string().min(1),
	drag: z.enum(DragRule).optional(),
	drop: z.boolean().optional(),
});

// `name` is the template name; the core flow stays FLOW_NAME.
export const flowSpec = z.strictObject({
	name: z.string().min(1),
	stages: z.record(stageId, specStage),
	effects: z.record(effectName, specEffect),
	columns: z.array(specColumn),
});
