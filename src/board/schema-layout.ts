import { z } from "zod";
import { Tone } from "../flow/index.js";
import { ColumnRole, DragRule } from "../spec/index.js";

// One board column of the active spec, with its resolved drag and drop rules (ADR 0022).
export const layoutColumn = z.object({
	stage: z.string(),
	title: z.string(),
	icon: z.string(),
	drag: z.enum(DragRule),
	drop: z.boolean(),
	// What the stage is for, from the pinned spec(s) (columnRoleOf); the board groups columns into lanes by it.
	role: z.enum(ColumnRole),
});

// One action of a task's pinned stage, in spec order (ADR 0024). `target` is set only for builtIn=false
// actions whose block moves the task (actionTarget).
export const layoutAction = z.object({
	effect: z.string(),
	label: z.string(),
	tone: z.enum(Tone),
	builtIn: z.boolean(),
	needsComment: z.boolean(),
	relabeled: z.boolean(),
	retoned: z.boolean(),
	target: z.string().optional(),
});

// `fallback`: KANBAN_SPEC columns whose stage the spec's columns lack, for rows still in them.
export const boardLayout = z.object({
	columns: z.array(layoutColumn),
	fallback: z.array(layoutColumn),
});

export type LayoutColumn = z.infer<typeof layoutColumn>;
export type LayoutAction = z.infer<typeof layoutAction>;
export type BoardLayout = z.infer<typeof boardLayout>;
