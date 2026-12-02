import { z } from "zod";
import { question } from "./schema.js";
import { type Brief, IntakeStatus, type Session } from "./types.js";
import { validateBrief } from "./validate.js";

const BUSY = new Set(["active", "starting", "pending", "stopping"]);

// A brief that passed `validateBrief`, typed as such for the app (ids filled in).
const storedBrief = z.custom<Brief>((value) => validateBrief(value).ok);

// What the window reads (RPC `intakeState`). `waiting`: a question is shown only while the model is not
// working, so a person who typed an answer into the chat does not see the old card.
export const intakeView = z.strictObject({
	id: z.string(),
	tracker: z.string(),
	threadId: z.string().nullable(),
	status: z.enum(IntakeStatus),
	error: z.string().nullable(),
	text: z.string(),
	question: question.nullable(),
	waiting: z.boolean(),
	brief: storedBrief.nullable(),
	asked: z.number(),
	taskKey: z.string().nullable(),
	model: z.string().nullable(),
	// The preset the owner chose for the task (ADR 0092), so a retry keeps it; null is the project's.
	preset: z.string().nullable(),
	threadStatus: z.string().nullable(),
});

export type IntakeView = z.infer<typeof intakeView>;

export const viewOf = (
	session: Session,
	threadStatus: string | null,
): IntakeView => ({
	id: session.id,
	tracker: session.projectId,
	threadId: session.threadId,
	status: session.status,
	error: session.error,
	text: session.text,
	question: session.question,
	waiting:
		session.status === IntakeStatus.Interviewing &&
		session.question !== null &&
		!(threadStatus !== null && BUSY.has(threadStatus)),
	brief: session.brief,
	asked: session.asked,
	taskKey: session.taskKey,
	model: session.model,
	preset: session.presetOverride,
	threadStatus,
});
