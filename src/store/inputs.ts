import { z } from "zod";
import { CommentKind, LiveStatus, Priority } from "./types.js";

const text = z.string().trim().min(1);

export const projectInput = z.object({
	prefix: z.string().regex(/^[A-Z][A-Z0-9]*$/),
	name: text,
	bbProjectId: z.string().min(1).optional(),
});

export const taskInput = z.object({
	projectId: text,
	title: text,
	description: z.string().optional(),
	priority: z.enum(Priority).optional(),
	parentTaskId: text.optional(),
	position: z.number().optional(),
	// The task's own preset (ADR 0090); absent runs on the project's preset.
	presetOverride: text.optional(),
});

export const taskPatch = z.object({
	title: text.optional(),
	description: z.string().optional(),
	priority: z.enum(Priority).optional(),
	parentTaskId: text.nullable().optional(),
	position: z.number().optional(),
});

export const commentInput = z.object({
	taskId: text,
	kind: z.enum(CommentKind),
	authorName: text,
	threadId: text.optional(),
	body: text,
});

export const presetInput = z.object({
	name: text,
	providerId: text,
	modelId: text,
	reasoningLevel: text,
	permissionMode: text,
	environmentKind: text,
	baseBranch: text.optional(),
	machineId: text.optional(),
	instructions: z.string(),
});

export const threadInput = z.object({
	taskId: text,
	threadId: text,
	presetName: text,
	title: z.string(),
	liveStatus: z.enum(LiveStatus).optional(),
});
