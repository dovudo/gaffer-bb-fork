import type Database from "better-sqlite3";
import { BriefState } from "./brief-state.js";

const QUEUED = BriefState.Queued;
const RUNNING = BriefState.Running;
const READY = BriefState.Ready;
const FAILED = BriefState.Failed;

const stamp = () => new Date().toISOString();

// The moves of a brief between its states; each returns whether the row was in the state it expected.
export const briefWriteFunctions = (db: Database.Database) => {
	const run = (sql: string, ...values: (string | number | null)[]) =>
		db.prepare(sql).run(...values).changes > 0;

	// A new stop (or "Разобрать заново") replaces whatever the task had: the last brief per task is kept.
	// `stop` is the stop's key, or null when it is not known.
	const queueBrief = (
		taskId: string,
		counter: number,
		stop: string | null = null,
	) =>
		run(
			`INSERT INTO task_briefs (task_id, counter, state, refusals, stop, updated_at)
			VALUES (?, ?, '${QUEUED}', 0, ?, ?)
			ON CONFLICT (task_id) DO UPDATE SET counter = excluded.counter, state = excluded.state,
				thread_id = NULL, model = NULL, context = NULL, started_at = NULL, nudged_at = NULL,
				refusals = 0, body = NULL, rule = NULL, error = NULL, waiting_since = NULL,
				rule_outcome = NULL, stop = excluded.stop, updated_at = excluded.updated_at`,
			taskId,
			counter,
			stop,
			stamp(),
		);

	// The counter moved but the stop did not (a flow migration re-pins the task): the ready brief stays valid.
	const carryBrief = (taskId: string, from: number, to: number, stop: string) =>
		run(
			`UPDATE task_briefs SET counter = ?, updated_at = ?
			WHERE task_id = ? AND counter = ? AND state = '${READY}' AND stop = ?`,
			to,
			stamp(),
			taskId,
			from,
			stop,
		);

	const startBrief = (taskId: string, counter: number, at: number) =>
		run(
			`UPDATE task_briefs SET state = '${RUNNING}', started_at = ?, updated_at = ?
			WHERE task_id = ? AND counter = ? AND state = '${QUEUED}'`,
			at,
			stamp(),
			taskId,
			counter,
		);

	// What the tool checks a report against, and since when the task waits; set before the thread starts.
	const armBrief = (
		taskId: string,
		counter: number,
		context: string,
		waitingSince: number | null,
	) =>
		run(
			`UPDATE task_briefs SET context = ?, waiting_since = ?, updated_at = ?
			WHERE task_id = ? AND counter = ? AND state = '${RUNNING}'`,
			context,
			waitingSince,
			stamp(),
			taskId,
			counter,
		);

	const setBriefThread = (
		taskId: string,
		counter: number,
		threadId: string,
		model: string,
	) =>
		run(
			`UPDATE task_briefs SET thread_id = ?, model = ?, updated_at = ?
			WHERE task_id = ? AND counter = ? AND state = '${RUNNING}'`,
			threadId,
			model,
			stamp(),
			taskId,
			counter,
		);

	const nudgeBrief = (threadId: string, at: number) =>
		run(
			`UPDATE task_briefs SET nudged_at = ? WHERE thread_id = ? AND state = '${RUNNING}'`,
			at,
			threadId,
		);

	// One more refused report; returns how many there are now (0 when the thread writes no brief).
	const refuseBrief = (threadId: string): number => {
		run(
			`UPDATE task_briefs SET refusals = refusals + 1 WHERE thread_id = ? AND state = '${RUNNING}'`,
			threadId,
		);

		const row: unknown = db
			.prepare(
				`SELECT refusals FROM task_briefs WHERE thread_id = ? AND state = '${RUNNING}'`,
			)
			.pluck()
			.get(threadId);

		return typeof row === "number" ? row : 0;
	};

	// `ruleOutcome`: the pending owner rule the brief names (ADR 0077), or null.
	const finishBrief = (
		threadId: string,
		body: string,
		rule: string | null,
		ruleOutcome: string | null = null,
	) =>
		run(
			`UPDATE task_briefs SET state = '${READY}', body = ?, rule = ?, rule_outcome = ?, error = NULL,
				updated_at = ? WHERE thread_id = ? AND state = '${RUNNING}'`,
			body,
			rule,
			ruleOutcome,
			stamp(),
			threadId,
		);

	// Moves the rule outcome of a ready brief on from the one expected (ADR 0077); false when it is not that one.
	const setRuleOutcome = (
		taskId: string,
		counter: number,
		from: string,
		to: string,
	) =>
		run(
			`UPDATE task_briefs SET rule_outcome = ?, updated_at = ?
			WHERE task_id = ? AND counter = ? AND state = '${READY}' AND rule_outcome = ?`,
			to,
			stamp(),
			taskId,
			counter,
			from,
		);

	const failBrief = (taskId: string, counter: number, error: string) =>
		run(
			`UPDATE task_briefs SET state = '${FAILED}', error = ?, updated_at = ?
			WHERE task_id = ? AND counter = ? AND state IN ('${QUEUED}', '${RUNNING}')`,
			error,
			stamp(),
			taskId,
			counter,
		);

	return {
		queueBrief,
		carryBrief,
		startBrief,
		armBrief,
		setBriefThread,
		nudgeBrief,
		refuseBrief,
		finishBrief,
		setRuleOutcome,
		failBrief,
	};
};
