import type Database from "better-sqlite3";
import { commentInput } from "./inputs.js";
import { commentRow } from "./schemas.js";
import { commentColumns } from "./sql.js";
import type { Comment } from "./types.js";

export const commentFunctions = (db: Database.Database) => {
	const addComment = (input: unknown): Comment => {
		const data = commentInput.parse(input);
		const result = db
			.prepare(
				`INSERT INTO comments (task_id, kind, author_name, thread_id, body, created_at)
				VALUES (?, ?, ?, ?, ?, ?)`,
			)
			.run(
				data.taskId,
				data.kind,
				data.authorName,
				data.threadId ?? null,
				data.body,
				new Date().toISOString(),
			);

		return commentRow.parse(
			db
				.prepare(`SELECT ${commentColumns} FROM comments WHERE id = ?`)
				.get(result.lastInsertRowid),
		);
	};

	const listComments = (taskId: string): Comment[] =>
		db
			.prepare(
				`SELECT ${commentColumns} FROM comments WHERE task_id = ? ORDER BY id`,
			)
			.all(taskId)
			.map((row) => commentRow.parse(row));

	return { addComment, listComments };
};
