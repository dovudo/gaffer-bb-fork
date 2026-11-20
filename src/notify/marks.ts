import type Database from "better-sqlite3";
import { z } from "zod";

// One row per task: the stage it was last seen in and whether that entry was announced. Kept in the
// plugin's own database, created here (no shared migration), so it survives an engine restart (ADR 0045).
export enum MarkState {
	// Not in a stage that notifies.
	Idle = "idle",
	// Entered a notify stage; waits for the batching window.
	Pending = "pending",
	// Announced, or entered while notifications were off.
	Sent = "sent",
	// Left the stage before the window ended, so nobody needs to hear of it.
	Dropped = "dropped",
	// The send failed too often; logged and given up.
	Failed = "failed",
}

const markRow = z.object({
	task_id: z.string(),
	stage: z.string(),
	state: z.enum(MarkState),
	reason: z.string().nullable(),
	entered_at: z.number(),
	attempts: z.number(),
	retry_at: z.number(),
	reminded_at: z.number(),
});

export type Mark = {
	taskId: string;
	stage: string;
	state: MarkState;
	reason: string | null;
	enteredAt: number;
	attempts: number;
	retryAt: number;
	// When the long wait in this entry was last recalled to the owner (ADR 0074); 0 never.
	remindedAt: number;
};

const markOf = (row: z.infer<typeof markRow>): Mark => ({
	taskId: row.task_id,
	stage: row.stage,
	state: row.state,
	reason: row.reason,
	enteredAt: row.entered_at,
	attempts: row.attempts,
	retryAt: row.retry_at,
	remindedAt: row.reminded_at,
});

export const openMarks = (db: Database.Database) => {
	db.exec(`CREATE TABLE IF NOT EXISTS gaffer_notify_marks (
		task_id TEXT PRIMARY KEY,
		stage TEXT NOT NULL,
		state TEXT NOT NULL,
		reason TEXT,
		entered_at INTEGER NOT NULL,
		attempts INTEGER NOT NULL DEFAULT 0,
		retry_at INTEGER NOT NULL DEFAULT 0
	)`);
	// Added for the long-wait reminder (ADR 0074) to a table that may already exist.
	const columns = db.prepare("PRAGMA table_info(gaffer_notify_marks)").all();

	if (
		!columns.some(
			(row) => z.object({ name: z.string() }).parse(row).name === "reminded_at",
		)
	) {
		db.exec(
			"ALTER TABLE gaffer_notify_marks ADD COLUMN reminded_at INTEGER NOT NULL DEFAULT 0",
		);
	}

	db.exec(
		"CREATE TABLE IF NOT EXISTS gaffer_notify_meta (name TEXT PRIMARY KEY, value TEXT NOT NULL)",
	);

	const get = (taskId: string): Mark | undefined => {
		const row = db
			.prepare("SELECT * FROM gaffer_notify_marks WHERE task_id = ?")
			.get(taskId);

		return row === undefined ? undefined : markOf(markRow.parse(row));
	};

	const put = (mark: Mark) => {
		db.prepare(
			`INSERT INTO gaffer_notify_marks (task_id, stage, state, reason, entered_at, attempts, retry_at, reminded_at)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(task_id) DO UPDATE SET stage = excluded.stage, state = excluded.state,
				reason = excluded.reason, entered_at = excluded.entered_at,
				attempts = excluded.attempts, retry_at = excluded.retry_at, reminded_at = excluded.reminded_at`,
		).run(
			mark.taskId,
			mark.stage,
			mark.state,
			mark.reason,
			mark.enteredAt,
			mark.attempts,
			mark.retryAt,
			mark.remindedAt,
		);
	};

	const pending = (): Mark[] =>
		db
			.prepare(
				"SELECT * FROM gaffer_notify_marks WHERE state = ? ORDER BY entered_at, task_id",
			)
			.all(MarkState.Pending)
			.map((row) => markOf(markRow.parse(row)));

	const all = (): Mark[] =>
		db
			.prepare("SELECT * FROM gaffer_notify_marks ORDER BY entered_at, task_id")
			.all()
			.map((row) => markOf(markRow.parse(row)));

	const forget = (keep: string[]) => {
		const ids = new Set(keep);

		for (const row of db
			.prepare("SELECT task_id FROM gaffer_notify_marks")
			.all()) {
			const { task_id: taskId } = z.object({ task_id: z.string() }).parse(row);

			if (!ids.has(taskId)) {
				db.prepare("DELETE FROM gaffer_notify_marks WHERE task_id = ?").run(
					taskId,
				);
			}
		}
	};

	// The first pass ever only records where tasks stand, so an upgrade does not announce every waiting task.
	const baselined = () =>
		db
			.prepare("SELECT value FROM gaffer_notify_meta WHERE name = 'baseline'")
			.get() !== undefined;

	const baseline = () => {
		db.prepare(
			"INSERT OR REPLACE INTO gaffer_notify_meta (name, value) VALUES ('baseline', '1')",
		).run();
	};

	// Small facts of the plugin's own, kept by name: the question digest's times (ADR 0057).
	const meta = (name: string): string | undefined => {
		const row = db
			.prepare("SELECT value FROM gaffer_notify_meta WHERE name = ?")
			.get(name);

		return row === undefined
			? undefined
			: z.object({ value: z.string() }).parse(row).value;
	};

	const setMeta = (name: string, value: string | undefined) => {
		if (value === undefined) {
			db.prepare("DELETE FROM gaffer_notify_meta WHERE name = ?").run(name);

			return;
		}

		db.prepare(
			"INSERT OR REPLACE INTO gaffer_notify_meta (name, value) VALUES (?, ?)",
		).run(name, value);
	};

	return { get, put, pending, all, forget, baselined, baseline, meta, setMeta };
};

export type Marks = ReturnType<typeof openMarks>;
