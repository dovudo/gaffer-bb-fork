import type Database from "better-sqlite3";
import { z } from "zod";
import {
	BRIEF_COLUMNS,
	briefColumns,
	briefOf,
	briefValues,
	type QuestionBrief,
} from "./owner-question-brief.js";

// Who asked: the builder agent (`ask --non-blocking`) or the evaluator (verdict `owner`).
export enum QuestionSource {
	Builder = "builder",
	Evaluator = "evaluator",
	// Gaffer itself: a goal over its token budget (ADR 0076).
	Gaffer = "gaffer",
}

const questionRow = z
	.object({
		id: z.number().int(),
		taskId: z.string(),
		question: z.string(),
		blocking: z.number(),
		answer: z.string().nullable(),
		askedAt: z.string(),
		answeredAt: z.string().nullable(),
		source: z.enum(QuestionSource),
	})
	.extend(briefColumns.shape)
	.transform(({ context, options, recommended, why, ...row }) => ({
		...row,
		blocking: row.blocking !== 0,
		...briefOf({ context, options, recommended, why }),
	}));

export type OwnerQuestion = z.infer<typeof questionRow>;

export type NewQuestion = {
	taskId: string;
	question: string;
	blocking: boolean;
	source: QuestionSource;
	// ISO time; absent is now (tests fix it).
	at?: string;
	// The context, options and recommendation the asker gave (ADR 0068).
	brief?: QuestionBrief;
};

const COLUMNS = `id, task_id AS taskId, question, blocking, answer, asked_at AS askedAt,
	answered_at AS answeredAt, source, ${BRIEF_COLUMNS}`;

// An open question as the digest and the board read it: with the task's key and whether the task is closed.
export type OpenQuestion = OwnerQuestion & { key: string; stage: string };

// The owner's question queue (ADR 0057). The store keeps the rows and enforces only that an answer is written
// once; who may ask or answer, and where an answer goes, is the owner-questions module's business.
export const ownerQuestionFunctions = (db: Database.Database) => {
	const addOwnerQuestion = (input: NewQuestion): OwnerQuestion => {
		const result = db
			.prepare(
				`INSERT INTO owner_questions (task_id, question, blocking, asked_at, source, ${BRIEF_COLUMNS})
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				input.taskId,
				input.question,
				input.blocking ? 1 : 0,
				input.at ?? new Date().toISOString(),
				input.source,
				...briefValues(input.brief),
			);

		return questionRow.parse(
			db
				.prepare(`SELECT ${COLUMNS} FROM owner_questions WHERE id = ?`)
				.get(result.lastInsertRowid),
		);
	};

	const getOwnerQuestion = (id: number): OwnerQuestion | undefined => {
		const row = db
			.prepare(`SELECT ${COLUMNS} FROM owner_questions WHERE id = ?`)
			.get(id);

		return row === undefined ? undefined : questionRow.parse(row);
	};

	// Oldest first.
	const listOwnerQuestions = (taskId: string): OwnerQuestion[] =>
		db
			.prepare(
				`SELECT ${COLUMNS} FROM owner_questions WHERE task_id = ? ORDER BY id`,
			)
			.all(taskId)
			.map((row) => questionRow.parse(row));

	// Writes the answer once: false when the question does not exist or was answered already.
	const answerOwnerQuestion = (
		id: number,
		answer: string,
		at?: string,
	): boolean =>
		db
			.prepare(
				`UPDATE owner_questions SET answer = ?, answered_at = ? WHERE id = ? AND answer IS NULL`,
			)
			.run(answer, at ?? new Date().toISOString(), id).changes > 0;

	// A person's answer through the flow's own `answer` action closes the blocking questions of the task that
	// are still open; returns how many.
	const answerOpenBlocking = (
		taskId: string,
		answer: string,
		at?: string,
	): number =>
		db
			.prepare(
				`UPDATE owner_questions SET answer = ?, answered_at = ?
				WHERE task_id = ? AND blocking = 1 AND answer IS NULL`,
			)
			.run(answer, at ?? new Date().toISOString(), taskId).changes;

	// Every unanswered question with its task's key and stored stage, oldest first.
	const listOpenQuestions = (): OpenQuestion[] =>
		db
			.prepare(
				`SELECT q.id, q.task_id AS taskId, q.question, q.blocking, q.answer, q.asked_at AS askedAt,
					q.answered_at AS answeredAt, q.source, q.context, q.options, q.recommended, q.why, p.prefix || '-' || t.number AS key, t.stage AS stage
				FROM owner_questions q
				JOIN tasks t ON t.id = q.task_id
				JOIN projects p ON p.id = t.project_id
				WHERE q.answer IS NULL ORDER BY q.id`,
			)
			.all()
			.map((row) =>
				questionRow
					.and(z.object({ key: z.string(), stage: z.string() }))
					.parse(row),
			);

	return {
		addOwnerQuestion,
		getOwnerQuestion,
		listOwnerQuestions,
		answerOwnerQuestion,
		answerOpenBlocking,
		listOpenQuestions,
	};
};
