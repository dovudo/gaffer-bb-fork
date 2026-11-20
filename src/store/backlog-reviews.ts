import type Database from "better-sqlite3";
import { z } from "zod";

export enum BacklogReviewState {
	Running = "running",
	Ready = "ready",
	Failed = "failed",
}

const reviewRow = z.object({
	id: z.number(),
	projectId: z.string(),
	state: z.enum(BacklogReviewState),
	tasks: z
		.string()
		.transform((text) => z.array(z.string()).parse(JSON.parse(text))),
	threadId: z.string().nullable(),
	model: z.string().nullable(),
	startedAt: z.number(),
	nudgedAt: z.number().nullable(),
	finishedAt: z.number().nullable(),
	refusals: z.number(),
	error: z.string().nullable(),
});

export type BacklogReview = z.infer<typeof reviewRow>;

const COLUMNS = `id, project_id AS projectId, state, tasks, thread_id AS threadId, model, started_at AS startedAt,
	nudged_at AS nudgedAt, finished_at AS finishedAt, refusals, error`;

// The review agent threads of the weekly backlog review (ADR 0079).
export const backlogReviewFunctions = (db: Database.Database) => {
	const select = (where: string, ...args: (string | number)[]) =>
		db
			.prepare(`SELECT ${COLUMNS} FROM backlog_reviews ${where}`)
			.all(...args)
			.map((row) => reviewRow.parse(row));

	// Changes a running review only: one that is over keeps its outcome.
	const set = (id: number, sql: string, ...args: (string | number | null)[]) =>
		db
			.prepare(
				`UPDATE backlog_reviews SET ${sql} WHERE id = ? AND state = 'running'`,
			)
			.run(...args, id).changes > 0;

	return {
		addBacklogReview: (projectId: string, taskIds: string[], at: number) =>
			Number(
				db
					.prepare(
						"INSERT INTO backlog_reviews (project_id, state, tasks, started_at) VALUES (?, 'running', ?, ?)",
					)
					.run(projectId, JSON.stringify(taskIds), at).lastInsertRowid,
			),
		runningBacklogReviews: () => select("WHERE state = 'running' ORDER BY id"),
		backlogReviewByThread: (threadId: string) =>
			select("WHERE thread_id = ?", threadId)[0],
		setBacklogReviewThread: (id: number, threadId: string, model: string) =>
			set(id, "thread_id = ?, model = ?", threadId, model),
		nudgeBacklogReview: (id: number, at: number) =>
			set(id, "nudged_at = ?", at),
		refuseBacklogReview: (id: number) => {
			set(id, "refusals = refusals + 1");

			return select("WHERE id = ?", id)[0]?.refusals ?? 0;
		},
		failBacklogReview: (id: number, error: string, at: number) =>
			set(id, "state = 'failed', error = ?, finished_at = ?", error, at),
		lastBacklogReview: (projectId: string) =>
			select("WHERE project_id = ? ORDER BY id DESC LIMIT 1", projectId)[0],
	};
};
