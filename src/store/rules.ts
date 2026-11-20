import type Database from "better-sqlite3";
import { z } from "zod";

// A rule for every project; any other scope is a project id.
export const GLOBAL_SCOPE = "global";

const ruleRow = z.object({
	id: z.number().int(),
	scope: z.string(),
	text: z.string(),
	prefer: z.string(),
	sourceTask: z.string().nullable(),
	sourceAt: z.number().nullable(),
	enabled: z.number().transform((value) => value === 1),
	uses: z.number().int(),
	lastUsedAt: z.number().nullable(),
	wrong: z.number().int(),
	createdAt: z.number(),
	updatedAt: z.number(),
});

export type Rule = z.infer<typeof ruleRow>;

export type NewRule = {
	scope: string;
	text: string;
	prefer: string;
	sourceTask: string | null;
	sourceAt: number | null;
	at: number;
};

const COLUMNS = `id, scope, text, prefer, source_task AS sourceTask, source_at AS sourceAt, enabled, uses,
	last_used_at AS lastUsedAt, wrong, created_at AS createdAt, updated_at AS updatedAt`;

// The owner's rules (ADR 0077); src/rules/ decides when one applies.
export const ruleFunctions = (db: Database.Database) => {
	const many = (where: string, ...values: string[]): Rule[] =>
		db
			.prepare(`SELECT ${COLUMNS} FROM owner_rules ${where} ORDER BY id`)
			.all(...values)
			.map((row) => ruleRow.parse(row));

	const getRule = (id: number): Rule | undefined => {
		const row = db
			.prepare(`SELECT ${COLUMNS} FROM owner_rules WHERE id = ?`)
			.get(id);

		return row === undefined ? undefined : ruleRow.parse(row);
	};

	const addRule = (input: NewRule): Rule => {
		const id = db
			.prepare(
				`INSERT INTO owner_rules (scope, text, prefer, source_task, source_at, created_at, updated_at)
				VALUES (?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				input.scope,
				input.text,
				input.prefer,
				input.sourceTask,
				input.sourceAt,
				input.at,
				input.at,
			).lastInsertRowid;

		const added = getRule(Number(id));

		if (!added) {
			throw new Error(`Gaffer: rule ${id} was not saved`);
		}

		return added;
	};

	const change = (sql: string, ...values: (string | number)[]) =>
		db.prepare(sql).run(...values).changes > 0;

	return {
		getRule,
		addRule,
		listRules: () => many(""),
		// The enabled rules a task of the project may be decided by: global ones and the project's own.
		rulesFor: (projectId: string) =>
			many("WHERE enabled = 1 AND scope IN (?, ?)", GLOBAL_SCOPE, projectId),
		editRule: (id: number, text: string, at: number) =>
			change(
				"UPDATE owner_rules SET text = ?, updated_at = ? WHERE id = ?",
				text,
				at,
				id,
			),
		setRuleEnabled: (id: number, enabled: boolean, at: number) =>
			change(
				"UPDATE owner_rules SET enabled = ?, updated_at = ? WHERE id = ?",
				enabled ? 1 : 0,
				at,
				id,
			),
		removeRule: (id: number) =>
			change("DELETE FROM owner_rules WHERE id = ?", id),
	};
};
