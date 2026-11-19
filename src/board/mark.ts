import type Database from "better-sqlite3";
import { z } from "zod";

const markRow = z.object({ mark: z.string() });

// One value that moves when tasks, labels, comments, threads, projects, flow versions or owner briefs change, whoever
// wrote them; a new flow version refreshes the board's layout (ADR 0022).
export const boardMark = (db: Pick<Database.Database, "prepare">) =>
	markRow.parse(
		db
			.prepare(
				`SELECT (SELECT COUNT(*) || ':' || IFNULL(MAX(updated_at), '') FROM tasks) || '|' ||
					(SELECT COUNT(*) || ':' || IFNULL(MAX(rowid), '') FROM task_labels) || '|' ||
					(SELECT COUNT(*) || ':' || IFNULL(MAX(rowid), '') FROM projects) || '|' ||
					(SELECT COUNT(*) || ':' || IFNULL(MAX(id), '') FROM comments) || '|' ||
					(SELECT COUNT(*) || ':' || IFNULL(MAX(id), '') FROM flow_versions) || '|' ||
					(SELECT COUNT(*) || ':' || IFNULL(MAX(updated_at), '') || ':' ||
						IFNULL(GROUP_CONCAT(state), '') FROM task_briefs) || '|' ||
					(SELECT COUNT(*) || ':' || IFNULL(MAX(attached_at), '') || ':' ||
						IFNULL(GROUP_CONCAT(live_status), '') FROM
						(SELECT attached_at, live_status FROM task_threads ORDER BY rowid)) AS mark`,
			)
			.get(),
	).mark;
