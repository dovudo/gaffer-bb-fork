import type Database from "better-sqlite3";
import { z } from "zod";

export enum ProposalKind {
	NewTask = "new_task",
	ContinueTask = "continue_task",
}

export enum ProposalStatus {
	Pending = "pending",
	Accepted = "accepted",
	Dismissed = "dismissed",
}

// What the last check of a source found.
export enum TriageVerdict {
	Finished = "finished",
	Unfinished = "unfinished",
	Unclear = "unclear",
}

const markRow = z.object({
	sourceId: z.string(),
	kind: z.string(),
	sourceUpdatedAt: z.number(),
	verdict: z.enum(TriageVerdict),
	proposalId: z.string().nullable(),
	checkedAt: z.number(),
});

const proposalRow = z.object({
	id: z.string(),
	kind: z.enum(ProposalKind),
	taskId: z.string(),
	threadId: z.string().nullable(),
	runId: z.string(),
	status: z.enum(ProposalStatus),
	body: z.string(),
	createdAt: z.number(),
	decidedAt: z.number().nullable(),
});

export type TriageMark = z.infer<typeof markRow>;
export type ProposalRow = z.infer<typeof proposalRow>;

const markSelect = `SELECT source_id AS sourceId, kind, source_updated_at AS sourceUpdatedAt, verdict,
	proposal_id AS proposalId, checked_at AS checkedAt FROM triage_marks`;
const proposalSelect = `SELECT id, kind, task_id AS taskId, thread_id AS threadId, run_id AS runId, status, body,
	created_at AS createdAt, decided_at AS decidedAt FROM proposals`;

// The store keeps rows; src/triage/ owns the meaning of `body`.
export const triageFunctions = (db: Database.Database) => {
	const getTriageMark = (sourceId: string): TriageMark | undefined => {
		const row = db.prepare(`${markSelect} WHERE source_id = ?`).get(sourceId);

		return row === undefined ? undefined : markRow.parse(row);
	};

	const putTriageMark = (mark: TriageMark): void => {
		db.prepare(
			`INSERT INTO triage_marks (source_id, kind, source_updated_at, verdict, proposal_id, checked_at)
			VALUES (?, ?, ?, ?, ?, ?)
			ON CONFLICT (source_id) DO UPDATE SET kind = excluded.kind, source_updated_at = excluded.source_updated_at,
				verdict = excluded.verdict, proposal_id = excluded.proposal_id, checked_at = excluded.checked_at`,
		).run(
			mark.sourceId,
			mark.kind,
			mark.sourceUpdatedAt,
			mark.verdict,
			mark.proposalId,
			mark.checkedAt,
		);
	};

	const addProposal = (input: {
		id: string;
		kind: ProposalKind;
		taskId: string;
		threadId: string | null;
		runId: string;
		body: string;
		now: number;
	}): ProposalRow => {
		db.prepare(
			`INSERT INTO proposals (id, kind, task_id, thread_id, run_id, status, body, created_at)
			VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)`,
		).run(
			input.id,
			input.kind,
			input.taskId,
			input.threadId,
			input.runId,
			input.body,
			input.now,
		);

		return proposalRow.parse(
			db.prepare(`${proposalSelect} WHERE id = ?`).get(input.id),
		);
	};

	const getProposal = (id: string): ProposalRow | undefined => {
		const row = db.prepare(`${proposalSelect} WHERE id = ?`).get(id);

		return row === undefined ? undefined : proposalRow.parse(row);
	};

	const pendingProposalOf = (taskId: string): ProposalRow | undefined => {
		const row = db
			.prepare(
				`${proposalSelect} WHERE task_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
			)
			.get(taskId);

		return row === undefined ? undefined : proposalRow.parse(row);
	};

	const listPendingProposals = (): ProposalRow[] =>
		db
			.prepare(
				`${proposalSelect} WHERE status = 'pending' ORDER BY created_at, id`,
			)
			.all()
			.map((row) => proposalRow.parse(row));

	const listRunProposals = (runId: string): ProposalRow[] =>
		db
			.prepare(`${proposalSelect} WHERE run_id = ? ORDER BY created_at, id`)
			.all(runId)
			.map((row) => proposalRow.parse(row));

	// True when the proposal was pending: a second decision of the same proposal changes nothing.
	const decideProposal = (
		id: string,
		status: ProposalStatus.Accepted | ProposalStatus.Dismissed,
		now: number,
	): boolean =>
		db
			.prepare(
				"UPDATE proposals SET status = ?, decided_at = ? WHERE id = ? AND status = 'pending'",
			)
			.run(status, now, id).changes > 0;

	return {
		getTriageMark,
		putTriageMark,
		addProposal,
		getProposal,
		pendingProposalOf,
		listPendingProposals,
		listRunProposals,
		decideProposal,
	};
};
