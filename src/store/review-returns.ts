import type Database from "better-sqlite3";
import { z } from "zod";

const returnRow = z.object({
	taskId: z.string(),
	reason: z.string(),
	round: z.number(),
	maxRounds: z.number(),
	returns: z.number(),
	returnedAt: z.number(),
	pushedAt: z.number().nullable(),
	dismissedAt: z.number().nullable(),
});

export type ReviewReturn = z.infer<typeof returnRow>;

// `counter`: the core counter of the evaluation; the same one again is a replay and changes nothing.
export type ReturnInput = Pick<
	ReviewReturn,
	"taskId" | "reason" | "round" | "maxRounds" | "returnedAt"
> & { counter: number };

const COLUMNS = `task_id AS taskId, reason, round, max_rounds AS maxRounds, returns, returned_at AS returnedAt,
	pushed_at AS pushedAt, dismissed_at AS dismissedAt`;

// The notices of tasks the check before Review sent back (ADR 0083).
export const reviewReturnFunctions = (db: Database.Database) => ({
	// A new return: the count goes up, the notice shows again even when the owner dismissed the last one.
	recordReviewReturn: (input: ReturnInput): void => {
		db.prepare(
			`INSERT INTO review_returns (task_id, reason, round, max_rounds, returns, returned_at, counter)
			VALUES (?, ?, ?, ?, 1, ?, ?)
			ON CONFLICT (task_id) DO UPDATE SET reason = excluded.reason, round = excluded.round,
			max_rounds = excluded.max_rounds, returns = review_returns.returns + 1,
			returned_at = excluded.returned_at, counter = excluded.counter, dismissed_at = NULL
			WHERE review_returns.counter <> excluded.counter`,
		).run(
			input.taskId,
			input.reason,
			input.round,
			input.maxRounds,
			input.returnedAt,
			input.counter,
		);
	},
	getReviewReturn: (taskId: string): ReviewReturn | undefined => {
		const row = db
			.prepare(`SELECT ${COLUMNS} FROM review_returns WHERE task_id = ?`)
			.get(taskId);

		return row === undefined ? undefined : returnRow.parse(row);
	},
	listReviewReturns: (): ReviewReturn[] =>
		db
			.prepare(`SELECT ${COLUMNS} FROM review_returns ORDER BY returned_at`)
			.all()
			.map((row) => returnRow.parse(row)),
	// The task reached Review: the notice and the count are gone.
	clearReviewReturn: (taskId: string): void => {
		db.prepare("DELETE FROM review_returns WHERE task_id = ?").run(taskId);
	},
	dismissReviewReturn: (taskId: string, at: number): void => {
		db.prepare(
			"UPDATE review_returns SET dismissed_at = ? WHERE task_id = ?",
		).run(at, taskId);
	},
	markReviewReturnsPushed: (taskIds: readonly string[], at: number): void => {
		const mark = db.prepare(
			"UPDATE review_returns SET pushed_at = ? WHERE task_id = ?",
		);

		for (const taskId of taskIds) {
			mark.run(at, taskId);
		}
	},
});
