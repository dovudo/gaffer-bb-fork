import type Database from "better-sqlite3";
import { z } from "zod";

const contractRow = z.object({
	body: z.string(),
	approvedAt: z.string().nullable(),
	updatedAt: z.string(),
});

export type ContractData = z.infer<typeof contractRow>;

// A task's contract is stored as the JSON the contract module owns; the store only keeps it (ADR 0050).
export const contractFunctions = (db: Database.Database) => {
	const getContractData = (taskId: string): ContractData | undefined => {
		const row = db
			.prepare(
				`SELECT body, approved_at AS approvedAt, updated_at AS updatedAt
				FROM task_contracts WHERE task_id = ?`,
			)
			.get(taskId);

		return row === undefined ? undefined : contractRow.parse(row);
	};

	// `approved` stamps the approval time (an owner's save); false keeps the stamp as it was.
	const saveContractData = (
		taskId: string,
		body: string,
		approved: boolean,
	): void => {
		const now = new Date().toISOString();

		db.prepare(
			`INSERT INTO task_contracts (task_id, body, approved_at, updated_at) VALUES (?, ?, ?, ?)
			ON CONFLICT (task_id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at,
				approved_at = COALESCE(excluded.approved_at, task_contracts.approved_at)`,
		).run(taskId, body, approved ? now : null, now);
	};

	// Only a task without a contract gets one: a replayed plan approval keeps the owner's edits.
	const addContractData = (taskId: string, body: string): boolean => {
		const now = new Date().toISOString();

		return (
			db
				.prepare(
					`INSERT INTO task_contracts (task_id, body, approved_at, updated_at) VALUES (?, ?, ?, ?)
					ON CONFLICT (task_id) DO NOTHING`,
				)
				.run(taskId, body, now, now).changes > 0
		);
	};

	return { getContractData, saveContractData, addContractData };
};
