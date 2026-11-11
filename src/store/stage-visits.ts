import type Database from "better-sqlite3";
import { z } from "zod";

const visitRow = z.object({
	taskId: z.string(),
	projectId: z.string(),
	prefix: z.string(),
	stage: z.string(),
	lane: z.string(),
	enteredAt: z.number(),
	leftAt: z.number().nullable(),
});

export type StageVisit = z.infer<typeof visitRow>;

export type StageVisitFilter = {
	// Visits that ended at or after this time, and the ones still open.
	since: number;
	projectId?: string;
	// Only projects that are not archived (the "all" tracker).
	activeProjects?: boolean;
};

// When tasks entered and left stages (ADR 0061). The projection records what the core says; the store
// only keeps the rows.
export const stageVisitFunctions = (db: Database.Database) => {
	// The task is in `stage` at `at`. A visit already open for that stage is left alone (a restart replays
	// the same stage); an open visit of another stage is closed first. True when a visit was opened.
	const recordStageVisit = (input: {
		taskId: string;
		stage: string;
		lane: string;
		at: number;
	}): boolean => {
		const open = db
			.prepare(
				"SELECT id, stage FROM stage_visits WHERE task_id = ? AND left_at IS NULL ORDER BY id DESC LIMIT 1",
			)
			.get(input.taskId);
		const parsed = z
			.object({ id: z.number(), stage: z.string() })
			.optional()
			.parse(open);

		if (parsed?.stage === input.stage) {
			return false;
		}

		db.transaction(() => {
			db.prepare(
				"UPDATE stage_visits SET left_at = ? WHERE task_id = ? AND left_at IS NULL",
			).run(input.at, input.taskId);
			db.prepare(
				"INSERT INTO stage_visits (task_id, stage, lane, entered_at) VALUES (?, ?, ?, ?)",
			).run(input.taskId, input.stage, input.lane, input.at);
		})();

		return true;
	};

	const listStageVisits = (filter: StageVisitFilter): StageVisit[] => {
		const where = ["(v.left_at IS NULL OR v.left_at >= ?)"];
		const args: (string | number)[] = [filter.since];

		if (filter.projectId !== undefined) {
			where.push("t.project_id = ?");
			args.push(filter.projectId);
		}
		if (filter.activeProjects === true) {
			where.push("p.archived_at IS NULL");
		}

		return db
			.prepare(
				`SELECT v.task_id AS taskId, t.project_id AS projectId, p.prefix AS prefix, v.stage, v.lane,
					v.entered_at AS enteredAt, v.left_at AS leftAt
				FROM stage_visits v JOIN tasks t ON t.id = v.task_id JOIN projects p ON p.id = t.project_id
				WHERE ${where.join(" AND ")} ORDER BY v.id`,
			)
			.all(...args)
			.map((row) => visitRow.parse(row));
	};

	return { recordStageVisit, listStageVisits };
};
