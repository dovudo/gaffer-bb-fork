import type Database from "better-sqlite3";
import { z } from "zod";

const overrideRow = z.object({ presetOverride: z.string().nullable() });

// The task's own preset (ADR 0092); null when the task runs on its project's preset or does not exist.
export const taskPresetFunctions = (db: Database.Database) => ({
	taskPresetOverride: (taskId: string): string | null => {
		const row = db
			.prepare(
				"SELECT preset_override AS presetOverride FROM tasks WHERE id = ?",
			)
			.get(taskId);

		return row === undefined ? null : overrideRow.parse(row).presetOverride;
	},
});
