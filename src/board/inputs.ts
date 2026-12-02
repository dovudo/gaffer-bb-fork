import { z } from "zod";
import { stageId } from "../spec/index.js";
import { Priority, Stage } from "../store/index.js";
import { column, versionField } from "./schema-row.js";

export const identifier = z.string().trim().min(1).max(200);
const title = z.string().trim().min(1).max(500);
const description = z.string().max(50000);
const labels = z.array(z.string().trim().min(1).max(100)).max(50);
const priority = z.enum(Priority);
const edge = z.object({
	from: identifier,
	kind: z.enum(["blocks", "parent"]),
	to: identifier,
});

export const keyInput = z.object({ key: identifier }).strict();
export const versionInput = z
	.object({ key: identifier, version: versionField })
	.strict();
export const trackerInput = z.object({ trackerId: identifier }).strict();
export const emptyInput = z.object({}).strict();
export const projectsInput = z
	.object({ includeArchived: z.boolean().optional() })
	.strict();
export const createInput = z
	.object({
		tracker: identifier,
		title,
		description: description.optional(),
		status: z.enum(["backlog", "todo"]).optional(),
		priority: priority.optional(),
		labels: labels.optional(),
		// The task's own preset (ADR 0092); absent runs on the project's preset.
		preset: identifier.optional(),
	})
	.strict();
export const updateInput = z
	.object({
		key: identifier,
		version: versionField,
		change: z
			.object({
				title: title.optional(),
				description: description.optional(),
				priority: priority.optional(),
				labels: labels.optional(),
			})
			.strict(),
	})
	.strict();
export const editInput = z
	.object({ key: identifier, version: versionField, description })
	.strict();
export const commentInput = z
	.object({ key: identifier, body: z.string().trim().min(1).max(20000) })
	.strict();
// A Column value maps to its stage; any other stage id is checked against the pin (ADR 0023).
export const moveInput = z
	.object({
		key: identifier,
		version: versionField,
		to: z.union([column, stageId]),
	})
	.strict();
export const stopInput = z
	.object({
		key: identifier,
		version: versionField,
		to: z.enum(["backlog", "todo", "canceled"]).optional(),
	})
	.strict();
export const markMergedInput = z
	.object({
		key: identifier,
		version: versionField,
		sha: z.string().trim().min(1).optional(),
		force: z.boolean().optional(),
	})
	.strict();
export const setStatusInput = z
	.object({
		key: identifier,
		version: versionField,
		status: z.enum(Stage),
		force: z.literal(true),
	})
	.strict();
export const deleteInput = z
	.object({
		key: identifier,
		version: versionField,
		force: z.boolean().optional(),
	})
	.strict();
export const requestChangesInput = z
	.object({ key: identifier, comment: z.string().trim().min(1).max(20000) })
	.strict();
export const revertInput = z
	.object({ key: identifier, cancel: z.boolean().optional() })
	.strict();
export const projectInput = z.object({ projectId: identifier }).strict();
export const configSetInput = z
	.object({
		projectId: identifier,
		patch: z
			.array(
				z
					.object({
						path: z.array(z.string().min(1)).min(1),
						value: z.unknown(),
					})
					.strict(),
			)
			.min(1),
	})
	.strict();
export const configResetInput = z
	.object({ projectId: identifier, path: z.array(z.string().min(1)).min(1) })
	.strict();
export const edgeInput = edge.strict();
export const continueBudgetInput = z
	.object({ key: identifier, limit: z.number().int().min(1) })
	.strict();
export const usageInput = z
	.object({ key: identifier, cached: z.boolean().optional() })
	.strict();
