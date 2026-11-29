import { z } from "zod";
import type { IntakeRow } from "../store/index.js";
import { question } from "./schema.js";
import { type Brief, IntakeStatus, type Session } from "./types.js";
import { validateBrief } from "./validate.js";

const workspace = z.strictObject({
	root: z.string(),
	directory: z.string(),
	clone: z.boolean(),
});

const status = z.enum(IntakeStatus);

// The JSON columns the store keeps as text. A value that no longer matches throws: a corrupt session must be
// seen, not skipped.
export const sessionOf = (row: IntakeRow): Session => ({
	id: row.id,
	projectId: row.projectId,
	threadId: row.threadId,
	status: status.parse(row.status),
	text: row.text,
	question:
		row.pending === null ? null : question.parse(JSON.parse(row.pending)),
	brief: row.brief === null ? null : storedBrief(row.brief),
	asked: row.asked,
	workspace:
		row.workspace === null ? null : workspace.parse(JSON.parse(row.workspace)),
	taskKey: row.taskKey,
	error: row.error,
	model: row.model,
	presetOverride: row.presetOverride,
	createdAt: row.createdAt,
	updatedAt: row.updatedAt,
});

// Stored briefs were validated before they were written, so the same check passes again.
const storedBrief = (body: string): Brief => {
	const checked = validateBrief(JSON.parse(body));

	if (!checked.ok) {
		throw new Error(`stored brief is invalid: ${checked.errors.join("; ")}`);
	}

	return checked.value;
};

export const OVER: readonly IntakeStatus[] = [
	IntakeStatus.Approved,
	IntakeStatus.Discarded,
	IntakeStatus.Failed,
];
