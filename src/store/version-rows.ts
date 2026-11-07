import { z } from "zod";

export const flowVersionRow = z.object({
	id: z.number().int(),
	projectId: z.string(),
	version: z.number().int().positive(),
	spec: z.string(),
	createdAt: z.string(),
});

// A task's store pin; null is the built-in KANBAN_SPEC.
export const taskPinRow = z.object({
	taskId: z.string(),
	key: z.string(),
	flowVersionId: z.number().int().nullable(),
});

export const flowMigrationRow = z.object({
	taskId: z.string(),
	flowVersionId: z.number().int(),
	expectedCounter: z.number().int().nonnegative(),
	createdAt: z.string(),
});
