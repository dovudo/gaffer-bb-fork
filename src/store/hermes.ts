import type Database from "better-sqlite3";
import { z } from "zod";

const hermesRow = z.object({
	sessionId: z.string(),
	taskId: z.string(),
	item: z.string(),
	missing: z.number().transform((value) => value !== 0),
	actedAt: z.number().nullable(),
	error: z.string().nullable(),
	updatedAt: z.number(),
});

// A Gaffer task that mirrors a Hermes review card (ADR 0071); src/hermes/ owns the meaning of `item`.
export type HermesLink = z.infer<typeof hermesRow>;

const select = `SELECT session_id AS sessionId, task_id AS taskId, item, missing, acted_at AS actedAt, error,
	updated_at AS updatedAt FROM hermes_tasks`;

export const hermesFunctions = (db: Database.Database) => {
	const one = (where: string, value: string): HermesLink | undefined => {
		const row = db.prepare(`${select} WHERE ${where} = ?`).get(value);

		return row === undefined ? undefined : hermesRow.parse(row);
	};

	const linkHermes = (input: {
		sessionId: string;
		taskId: string;
		item: string;
		now: number;
	}): HermesLink => {
		db.prepare(
			"INSERT INTO hermes_tasks (session_id, task_id, item, updated_at) VALUES (?, ?, ?, ?)",
		).run(input.sessionId, input.taskId, input.item, input.now);

		return hermesRow.parse(
			db.prepare(`${select} WHERE session_id = ?`).get(input.sessionId),
		);
	};

	// The card as the review shows it now; it is in the review again, so `missing` clears.
	const setHermesItem = (sessionId: string, item: string, now: number) => {
		db.prepare(
			"UPDATE hermes_tasks SET item = ?, missing = 0, updated_at = ? WHERE session_id = ?",
		).run(item, now, sessionId);
	};

	const setHermesMissing = (sessionId: string, now: number) => {
		db.prepare(
			"UPDATE hermes_tasks SET missing = 1, updated_at = ? WHERE session_id = ?",
		).run(now, sessionId);
	};

	// An action of the owner from Gaffer went through: when, and no refusal is shown any more.
	const setHermesActed = (sessionId: string, at: number) => {
		db.prepare(
			"UPDATE hermes_tasks SET acted_at = ?, error = NULL, updated_at = ? WHERE session_id = ?",
		).run(at, at, sessionId);
	};

	// Why the owner's last action from Gaffer did not go through; null clears it.
	const setHermesError = (
		sessionId: string,
		error: string | null,
		now: number,
	) => {
		db.prepare(
			"UPDATE hermes_tasks SET error = ?, updated_at = ? WHERE session_id = ?",
		).run(error, now, sessionId);
	};

	return {
		linkHermes,
		setHermesItem,
		setHermesMissing,
		setHermesActed,
		setHermesError,
		hermesBySession: (sessionId: string) => one("session_id", sessionId),
		hermesByTask: (taskId: string) => one("task_id", taskId),
		listHermes: (): HermesLink[] =>
			db
				.prepare(`${select} ORDER BY session_id`)
				.all()
				.map((row) => hermesRow.parse(row)),
	};
};
