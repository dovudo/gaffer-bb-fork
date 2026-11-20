import type Database from "better-sqlite3";
import { z } from "zod";
import { REFERENCE_PRESET } from "./types.js";

// The preset name `bb gaffer-bb attach` gives an owner's own thread (src/cli/thread-link.ts).
const ATTACHED_PRESET = "attached";

const threadIds = z.array(z.object({ threadId: z.string() }));

// Which threads of a task Gaffer archived when the task closed (ADR 0072). Only threads Gaffer started are
// tidied: a reference or an attached thread is the owner's and is never archived.
export const threadTidyFunctions = (db: Database.Database) => {
	const idsOf = (sql: string, taskId: string) =>
		threadIds
			.parse(db.prepare(sql).all(taskId, REFERENCE_PRESET, ATTACHED_PRESET))
			.map((row) => row.threadId);

	const listUntidiedThreads = (taskId: string): string[] =>
		idsOf(
			`SELECT thread_id AS threadId FROM task_threads
			WHERE task_id = ? AND tidied_at IS NULL AND preset_name NOT IN (?, ?) ORDER BY attached_at, rowid`,
			taskId,
		);

	const listTidiedThreads = (taskId: string): string[] =>
		idsOf(
			`SELECT thread_id AS threadId FROM task_threads
			WHERE task_id = ? AND tidied_at IS NOT NULL AND preset_name NOT IN (?, ?) ORDER BY attached_at, rowid`,
			taskId,
		);

	// `at` null: the thread is back in the sidebar.
	const markThreadTidied = (threadId: string, at: number | null): void => {
		db.prepare("UPDATE task_threads SET tidied_at = ? WHERE thread_id = ?").run(
			at,
			threadId,
		);
	};

	return { listUntidiedThreads, listTidiedThreads, markThreadTidied };
};
