import type Database from "better-sqlite3";
import { z } from "zod";
import { BriefState } from "./brief-state.js";
import { briefWriteFunctions } from "./brief-writes.js";

const briefRow = z.object({
	taskId: z.string(),
	counter: z.number().int(),
	state: z.enum(BriefState),
	threadId: z.string().nullable(),
	model: z.string().nullable(),
	context: z.string().nullable(),
	startedAt: z.number().nullable(),
	nudgedAt: z.number().nullable(),
	refusals: z.number().int(),
	body: z.string().nullable(),
	rule: z.string().nullable(),
	error: z.string().nullable(),
	waitingSince: z.number().nullable(),
	// The stop the brief was written for (src/briefer/ keys it); null on a row older than migration id 29.
	stop: z.string().nullable(),
	// What became of the owner rule the brief named (ADR 0077, rule-outcome.ts); null when it named none.
	ruleOutcome: z.string().nullable(),
	updatedAt: z.string(),
});

export type TaskBrief = z.infer<typeof briefRow>;

const COLUMNS = `task_id AS taskId, counter, state, thread_id AS threadId, model, context,
	started_at AS startedAt, nudged_at AS nudgedAt, refusals, body, rule, error,
	waiting_since AS waitingSince, stop, rule_outcome AS ruleOutcome, updated_at AS updatedAt`;

// The store keeps the rows and moves a brief only from the state it expects; the briefer module owns the
// JSON in `context` and `body` and decides when to start, stop or give up.
export const briefFunctions = (db: Database.Database) => {
	const one = (where: string, value: string): TaskBrief | undefined => {
		const row = db
			.prepare(`SELECT ${COLUMNS} FROM task_briefs WHERE ${where}`)
			.get(value);

		return row === undefined ? undefined : briefRow.parse(row);
	};

	const getBrief = (taskId: string) => one("task_id = ?", taskId);

	// The brief a briefer thread is writing now; a finished or replaced one is not its any more.
	const getBriefByThread = (threadId: string) =>
		one(`thread_id = ? AND state = '${BriefState.Running}'`, threadId);

	const listBriefs = (): TaskBrief[] =>
		db
			.prepare(`SELECT ${COLUMNS} FROM task_briefs ORDER BY updated_at`)
			.all()
			.map((row) => briefRow.parse(row));

	return { getBrief, getBriefByThread, listBriefs, ...briefWriteFunctions(db) };
};
