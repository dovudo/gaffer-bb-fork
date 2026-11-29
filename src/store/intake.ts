import type Database from "better-sqlite3";
import { z } from "zod";

const sessionRow = z.object({
	id: z.string(),
	projectId: z.string(),
	threadId: z.string().nullable(),
	status: z.string(),
	text: z.string(),
	pending: z.string().nullable(),
	brief: z.string().nullable(),
	asked: z.number(),
	workspace: z.string().nullable(),
	taskKey: z.string().nullable(),
	error: z.string().nullable(),
	model: z.string().nullable(),
	// The preset the owner chose for the task in the New task window (ADR 0092); null is the project's.
	presetOverride: z.string().nullable(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

export type IntakeRow = z.infer<typeof sessionRow>;

// The columns a write may change; the JSON ones are written as the text the intake module made.
export type IntakePatch = Partial<
	Omit<
		IntakeRow,
		"id" | "projectId" | "text" | "presetOverride" | "createdAt" | "updatedAt"
	>
>;

const COLUMN: Record<keyof IntakePatch, string> = {
	threadId: "thread_id",
	status: "status",
	pending: "pending",
	brief: "brief",
	asked: "asked",
	workspace: "workspace",
	taskKey: "task_key",
	error: "error",
	model: "model",
};

const select = `SELECT id, project_id AS projectId, thread_id AS threadId, status, text, pending, brief,
	asked, workspace, task_key AS taskKey, error, model, preset_override AS presetOverride, created_at AS createdAt, updated_at AS updatedAt
	FROM intake_sessions`;

// Interview sessions (ADR 0051): the store keeps rows, the intake module owns their meaning.
export const intakeFunctions = (db: Database.Database) => {
	const getIntakeSession = (id: string): IntakeRow | undefined => {
		const row = db.prepare(`${select} WHERE id = ?`).get(id);

		return row === undefined ? undefined : sessionRow.parse(row);
	};

	const getIntakeByThread = (threadId: string): IntakeRow | undefined => {
		const row = db.prepare(`${select} WHERE thread_id = ?`).get(threadId);

		return row === undefined ? undefined : sessionRow.parse(row);
	};

	const listIntakeSessions = (): IntakeRow[] =>
		db
			.prepare(`${select} ORDER BY created_at, id`)
			.all()
			.map((row) => sessionRow.parse(row));

	const createIntakeSession = (input: {
		id: string;
		projectId: string;
		status: string;
		text: string;
		presetOverride?: string | undefined;
	}): IntakeRow => {
		const now = new Date().toISOString();

		db.prepare(
			`INSERT INTO intake_sessions (id, project_id, status, text, preset_override, created_at, updated_at)
			VALUES (?, ?, ?, ?, ?, ?, ?)`,
		).run(
			input.id,
			input.projectId,
			input.status,
			input.text,
			input.presetOverride ?? null,
			now,
			now,
		);

		return sessionRow.parse(getIntakeSession(input.id));
	};

	// One write that only applies while the session is in one of `from` (when given): the answer to
	// "did I win?" is the return value, so two racing calls cannot both pass a status check.
	const patchIntakeSession = (
		id: string,
		patch: IntakePatch,
		from?: readonly string[],
	): boolean => {
		const keys = Object.keys(patch).filter(
			(key): key is keyof IntakePatch => key in COLUMN,
		);
		const sets = keys.map((key) => `${COLUMN[key]} = ?`);
		const values = keys.map((key) => patch[key] ?? null);
		const guard = from
			? ` AND status IN (${from.map(() => "?").join(", ")})`
			: "";

		return (
			db
				.prepare(
					`UPDATE intake_sessions SET ${[...sets, "updated_at = ?"].join(", ")} WHERE id = ?${guard}`,
				)
				.run(...values, new Date().toISOString(), id, ...(from ?? [])).changes >
			0
		);
	};

	return {
		getIntakeSession,
		getIntakeByThread,
		listIntakeSessions,
		createIntakeSession,
		patchIntakeSession,
	};
};
