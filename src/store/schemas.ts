import { z } from "zod";
import { CommentKind, LiveStatus, Priority, Stage } from "./types.js";

export const projectRow = z.object({
	id: z.string(),
	prefix: z.string(),
	name: z.string(),
	nextTaskNumber: z.number().int(),
	bbProjectId: z.string().nullable(),
	createdAt: z.string(),
	// When the project was archived (ADR 0058); null while it is active.
	archivedAt: z.string().nullable(),
});

export const taskRow = z.object({
	id: z.string(),
	projectId: z.string(),
	number: z.number().int(),
	key: z.string(),
	title: z.string(),
	description: z.string(),
	priority: z.enum(Priority),
	parentTaskId: z.string().nullable(),
	position: z.number(),
	stage: z.enum(Stage),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export const commentRow = z.object({
	id: z.number().int(),
	taskId: z.string(),
	kind: z.enum(CommentKind),
	authorName: z.string(),
	threadId: z.string().nullable(),
	body: z.string(),
	createdAt: z.string(),
});

export const presetRow = z.object({
	id: z.string(),
	name: z.string(),
	providerId: z.string(),
	modelId: z.string(),
	reasoningLevel: z.string(),
	permissionMode: z.string(),
	environmentKind: z.string(),
	baseBranch: z.string().nullable(),
	machineId: z.string().nullable(),
	instructions: z.string(),
});

export const taskThreadRow = z.object({
	taskId: z.string(),
	threadId: z.string(),
	presetName: z.string(),
	title: z.string(),
	liveStatus: z.enum(LiveStatus),
	attachedAt: z.string(),
	// Cumulative tokens bb reported for the thread; null before the first report.
	tokens: z.number().int().nullable(),
});

export const coreTaskRow = z.object({
	taskId: z.string(),
	coreTaskId: z.string(),
});

export const settingsRow = z.object({ data: z.string() });

export const labelRow = z.object({ name: z.string() });
export const countRow = z.object({ count: z.number().int() });
export const strandedRow = z.object({
	taskId: z.string(),
	blockerKey: z.string(),
});
