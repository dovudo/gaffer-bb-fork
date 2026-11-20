import type Database from "better-sqlite3";
import { z } from "zod";

export enum BacklogFlagState {
	Open = "open",
	Closed = "closed",
	Kept = "kept",
}

const flagRow = z.object({
	taskId: z.string(),
	reviewId: z.number(),
	verdict: z.string(),
	why: z.string(),
	evidence: z.string(),
	duplicateOf: z.string().nullable(),
	state: z.enum(BacklogFlagState),
	flaggedAt: z.number(),
	keptUntil: z.number().nullable(),
});

export type BacklogFlag = z.infer<typeof flagRow>;
export type NewBacklogFlag = Pick<
	BacklogFlag,
	"taskId" | "verdict" | "why" | "evidence" | "duplicateOf"
>;

const COLUMNS = `task_id AS taskId, review_id AS reviewId, verdict, why, evidence, duplicate_of AS duplicateOf,
	state, flagged_at AS flaggedAt, kept_until AS keptUntil`;

// What a review found (ADR 0079): the tasks it flagged, and the owner's «Закрыть» / «Оставить» on them.
export const backlogFlagFunctions = (db: Database.Database) => {
	const select = (where: string, ...args: (string | number)[]) =>
		db
			.prepare(`SELECT ${COLUMNS} FROM backlog_flags ${where}`)
			.all(...args)
			.map((row) => flagRow.parse(row));

	// The report lands in one go: the review is ready, its flags open, a task it now keeps loses an open flag.
	const finish = db.transaction(
		(reviewId: number, keep: string[], flags: NewBacklogFlag[], at: number) => {
			const done = db
				.prepare(
					"UPDATE backlog_reviews SET state = 'ready', finished_at = ? WHERE id = ? AND state = 'running'",
				)
				.run(at, reviewId).changes;

			if (done === 0) {
				return false;
			}

			for (const taskId of keep) {
				db.prepare(
					"DELETE FROM backlog_flags WHERE task_id = ? AND state = 'open'",
				).run(taskId);
			}

			for (const flag of flags) {
				db.prepare(
					`INSERT INTO backlog_flags (task_id, review_id, verdict, why, evidence, duplicate_of, state, flagged_at)
					VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
					ON CONFLICT (task_id) DO UPDATE SET review_id = excluded.review_id, verdict = excluded.verdict,
					why = excluded.why, evidence = excluded.evidence, duplicate_of = excluded.duplicate_of,
					state = 'open', flagged_at = excluded.flagged_at, kept_until = NULL`,
				).run(
					flag.taskId,
					reviewId,
					flag.verdict,
					flag.why,
					flag.evidence,
					flag.duplicateOf,
					at,
				);
			}

			return true;
		},
	);

	const mark = (
		taskId: string,
		state: BacklogFlagState,
		until: number | null,
	) =>
		db
			.prepare(
				"UPDATE backlog_flags SET state = ?, kept_until = ? WHERE task_id = ? AND state = 'open'",
			)
			.run(state, until, taskId).changes > 0;

	return {
		finishBacklogReview: (
			reviewId: number,
			keep: string[],
			flags: NewBacklogFlag[],
			at: number,
		): boolean => finish(reviewId, keep, flags, at),
		openBacklogFlags: () =>
			select("WHERE state = 'open' ORDER BY flagged_at, task_id"),
		backlogFlagOf: (taskId: string) => select("WHERE task_id = ?", taskId)[0],
		keepBacklogTask: (taskId: string, until: number) =>
			mark(taskId, BacklogFlagState.Kept, until),
		closeBacklogFlag: (taskId: string) =>
			mark(taskId, BacklogFlagState.Closed, null),
		// Tasks the owner kept that may not be flagged again before `now`.
		keptBacklogTasks: (now: number): Set<string> =>
			new Set(
				select("WHERE state = 'kept' AND kept_until > ?", now).map(
					(flag) => flag.taskId,
				),
			),
	};
};
