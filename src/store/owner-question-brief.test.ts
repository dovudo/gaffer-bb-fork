import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { createStore } from "./index.js";
import { QuestionSource } from "./owner-questions.js";
import { migrations } from "./sql.js";
import { openStore } from "./test-db.js";

const BRIEF = {
	context: "Задача актуальна, но описание устарело.",
	options: [
		{ label: "Расширить report_import", consequence: "один путь приёма" },
		{ label: "Новый роутер", consequence: "как в спецификации" },
	],
	recommended: 0,
	why: "меньше дублирования",
};

const setup = (store = openStore()) => {
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "t" });

	return { store, task };
};

describe("the brief of an owner question (ADR 0068)", () => {
	it("keeps the context, the options and the recommendation", () => {
		const { store, task } = setup();
		const asked = store.addOwnerQuestion({
			taskId: task.id,
			question: "Куда встраивать T5?",
			blocking: false,
			source: QuestionSource.Builder,
			brief: BRIEF,
		});

		expect(store.getOwnerQuestion(asked.id)?.brief).toEqual(BRIEF);
		expect(store.listOpenQuestions()[0]?.brief).toEqual(BRIEF);
	});

	it("has none for a question asked without one", () => {
		const { store, task } = setup();
		const asked = store.addOwnerQuestion({
			taskId: task.id,
			question: "Which region?",
			blocking: false,
			source: QuestionSource.Builder,
		});

		expect(store.getOwnerQuestion(asked.id)).not.toHaveProperty("brief");
	});

	it("reads a row written before the migration", () => {
		const db = new Database(":memory:");
		const last = migrations.length - 1;

		for (const statement of migrations.slice(0, last)) {
			db.exec(statement);
		}

		const { task } = setup(createStore(db));

		db.prepare(
			`INSERT INTO owner_questions (task_id, question, blocking, asked_at, source)
			VALUES (?, 'Old?', 1, '2026-01-01T00:00:00.000Z', 'evaluator')`,
		).run(task.id);
		db.exec(migrations[last] ?? "");

		const [row] = createStore(db).listOwnerQuestions(task.id);

		expect(row).toMatchObject({ question: "Old?", blocking: true });
		expect(row).not.toHaveProperty("brief");
	});

	it("drops a recommendation that names no option", () => {
		const { store, task } = setup();
		const asked = store.addOwnerQuestion({
			taskId: task.id,
			question: "Q?",
			blocking: false,
			source: QuestionSource.Builder,
			brief: { ...BRIEF, recommended: 7 },
		});

		expect(store.getOwnerQuestion(asked.id)?.brief?.recommended).toBeNull();
	});
});
