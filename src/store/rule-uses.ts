import type Database from "better-sqlite3";
import { z } from "zod";

const useRow = z.object({
	id: z.number().int(),
	ruleId: z.number().int(),
	taskId: z.string(),
	counter: z.number().int(),
	stage: z.string(),
	reason: z.string().nullable(),
	optionLabel: z.string(),
	action: z.string(),
	at: z.number(),
	wrong: z.number().transform((value) => value === 1),
});

export type RuleUse = z.infer<typeof useRow>;

export type NewRuleUse = Omit<RuleUse, "id" | "wrong">;

const COLUMNS = `id, rule_id AS ruleId, task_id AS taskId, counter, stage, reason, option_label AS optionLabel,
	action, at, wrong`;

// Decisions Gaffer took by an owner rule (ADR 0077): one row each, and the owner's "this was wrong" marks.
export const ruleUseFunctions = (db: Database.Database) => {
	const one = (where: string, value: string | number): RuleUse | undefined => {
		const row = db
			.prepare(`SELECT ${COLUMNS} FROM rule_uses WHERE ${where}`)
			.get(value);

		return row === undefined ? undefined : useRow.parse(row);
	};

	// Records the decision and counts it on its rule.
	const recordRuleUse = (input: NewRuleUse): RuleUse =>
		db.transaction(() => {
			const id = db
				.prepare(
					`INSERT INTO rule_uses (rule_id, task_id, counter, stage, reason, option_label, action, at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.run(
					input.ruleId,
					input.taskId,
					input.counter,
					input.stage,
					input.reason,
					input.optionLabel,
					input.action,
					input.at,
				).lastInsertRowid;

			db.prepare(
				"UPDATE owner_rules SET uses = uses + 1, last_used_at = ? WHERE id = ?",
			).run(input.at, input.ruleId);

			const added = one("id = ?", Number(id));

			if (!added) {
				throw new Error(`Gaffer: rule use ${id} was not saved`);
			}

			return added;
		})();

	// Marks one decision wrong and counts it on its rule, once per decision; false when it was marked already.
	const markRuleUseWrong = (useId: number, at: number): boolean =>
		db.transaction(() => {
			const use = one("id = ?", useId);

			if (!use || use.wrong) {
				return false;
			}

			db.prepare("UPDATE rule_uses SET wrong = 1 WHERE id = ?").run(useId);
			db.prepare(
				"UPDATE owner_rules SET wrong = wrong + 1, updated_at = ? WHERE id = ?",
			).run(at, use.ruleId);

			return true;
		})();

	return {
		recordRuleUse,
		markRuleUseWrong,
		getRuleUse: (id: number) => one("id = ?", id),
		// The task's newest decision by a rule.
		lastRuleUse: (taskId: string) =>
			one("task_id = ? ORDER BY at DESC, id DESC LIMIT 1", taskId),
		ruleUsesSince: (since: number): RuleUse[] =>
			db
				.prepare(`SELECT ${COLUMNS} FROM rule_uses WHERE at >= ? ORDER BY at`)
				.all(since)
				.map((row) => useRow.parse(row)),
	};
};
