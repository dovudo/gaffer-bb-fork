import type Database from "better-sqlite3";
import { z } from "zod";

const paths = z.array(z.string());
const filesRow = z.object({
	touches: z.string().nullable(),
	changed: z.string().nullable(),
});

const read = (text: string | null): string[] | null => {
	if (text === null) {
		return null;
	}

	const parsed = paths.safeParse(JSON.parse(text));

	return parsed.success ? parsed.data : null;
};

// What a task will change and what it changed (ADR 0078); null is unknown.
export const taskFileFunctions = (db: Database.Database) => {
	const row = (taskId: string) => {
		const found = db
			.prepare("SELECT touches, changed FROM task_files WHERE task_id = ?")
			.get(taskId);

		return found === undefined ? undefined : filesRow.parse(found);
	};

	const setTaskTouches = (taskId: string, touches: string[] | null): void => {
		db.prepare(
			`INSERT INTO task_files (task_id, touches) VALUES (?, ?)
			ON CONFLICT (task_id) DO UPDATE SET touches = excluded.touches`,
		).run(taskId, touches === null ? null : JSON.stringify(touches));
	};

	const setChangedFiles = (taskId: string, files: string[]): void => {
		db.prepare(
			`INSERT INTO task_files (task_id, changed) VALUES (?, ?)
			ON CONFLICT (task_id) DO UPDATE SET changed = excluded.changed`,
		).run(taskId, JSON.stringify(files));
	};

	const taskTouches = (taskId: string): string[] | null =>
		read(row(taskId)?.touches ?? null);

	const changedFilesOf = (taskId: string): string[] | null =>
		read(row(taskId)?.changed ?? null);

	return { setTaskTouches, setChangedFiles, taskTouches, changedFilesOf };
};
