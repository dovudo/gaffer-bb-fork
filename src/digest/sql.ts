import type Database from "better-sqlite3";
import { z } from "zod";
import { REFERENCE_PRESET } from "../store/index.js";

const KEY = "p.prefix || '-' || t.number AS key, t.title AS title";
const FROM =
	"FROM stage_visits v JOIN tasks t ON t.id = v.task_id JOIN projects p ON p.id = t.project_id";

const taskRow = z.object({ key: z.string(), title: z.string() });
const visitRow = taskRow.extend({
	taskId: z.string(),
	lane: z.string(),
	since: z.number(),
});
const countRow = z.object({ count: z.number() });
const tokenRow = z.object({ project: z.string(), tokens: z.number() });

// The digest's reads (ADR 0074): read-only queries over the tables the store keeps.
export const digestReads = (db: Database.Database) => {
	const count = (sql: string, ...args: string[]) =>
		countRow.parse(db.prepare(sql).get(...args)).count;

	// Tasks that reached done in the period, once each.
	const doneSince = (since: number) =>
		db
			.prepare(
				`SELECT DISTINCT ${KEY} ${FROM} WHERE v.stage = 'done' AND v.entered_at >= ? ORDER BY v.entered_at`,
			)
			.all(since)
			.map((row) => taskRow.parse(row));

	// Tasks whose open visit is in one of `lanes`, oldest first.
	const openIn = (lanes: readonly string[]) =>
		db
			.prepare(
				`SELECT v.task_id AS taskId, v.lane, v.entered_at AS since, ${KEY} ${FROM}
				WHERE v.left_at IS NULL AND v.lane IN (${lanes.map(() => "?").join(", ")})
				AND p.archived_at IS NULL ORDER BY v.entered_at`,
			)
			.all(...lanes)
			.map((row) => visitRow.parse(row));

	// System comments of the period whose text says `marker`.
	const saidSince = (since: string, marker: string) =>
		count(
			"SELECT COUNT(*) AS count FROM comments WHERE kind = 'system' AND created_at >= ? AND instr(body, ?) > 0",
			since,
			marker,
		);

	const briefsSince = (since: string) =>
		count(
			"SELECT COUNT(*) AS count FROM task_briefs WHERE state = 'ready' AND updated_at >= ?",
			since,
		);

	// Tokens of Gaffer's threads per project prefix; `attachedSince` keeps the threads started since then.
	const tokens = (attachedSince?: string) =>
		db
			.prepare(
				`SELECT p.prefix AS project, COALESCE(SUM(th.tokens), 0) AS tokens
				FROM task_threads th JOIN tasks t ON t.id = th.task_id JOIN projects p ON p.id = t.project_id
				WHERE th.preset_name != ? AND th.tokens IS NOT NULL ${attachedSince ? "AND th.attached_at >= ?" : ""}
				GROUP BY p.prefix ORDER BY p.prefix`,
			)
			.all(...[REFERENCE_PRESET, ...(attachedSince ? [attachedSince] : [])])
			.map((row) => tokenRow.parse(row));

	return { doneSince, openIn, saidSince, briefsSince, tokens };
};

export type DigestReads = ReturnType<typeof digestReads>;
