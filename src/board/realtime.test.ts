import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { migrations } from "../store/index.js";
import { boardMark } from "./mark.js";
import { boardRealtime } from "./realtime.js";

// A watcher whose mark follows a script; it aborts after the script is read through.
const scripted = (marks: (string | Error)[]) => {
	const controller = new AbortController();
	const published: string[] = [];
	const warnings: string[] = [];
	let index = 0;
	const realtime = boardRealtime({
		mark: () => {
			const next = marks[Math.min(index, marks.length - 1)];
			index += 1;

			if (index > marks.length) {
				controller.abort();
			}

			if (next instanceof Error) {
				throw next;
			}

			return next ?? "";
		},
		publish: (channel) => published.push(channel),
		warn: (message) => warnings.push(message),
		intervalMs: 1,
	});

	return { realtime, controller, published, warnings };
};

describe("boardRealtime", () => {
	it("publishes gaffer-changed once per change of the mark", async () => {
		const { realtime, controller, published } = scripted([
			"a",
			"a",
			"b",
			"b",
			"b",
			"c",
		]);

		await realtime.run(controller.signal);

		expect(published).toEqual(["gaffer-changed", "gaffer-changed"]);
	});

	it("warns about a throwing mark and keeps watching", async () => {
		const { realtime, controller, published, warnings } = scripted([
			"a",
			new Error("locked"),
			"a",
			"b",
		]);

		await realtime.run(controller.signal);

		expect(warnings[0]).toContain("locked");
		expect(published).toEqual(["gaffer-changed"]);
	});

	it("does not publish for the first look", async () => {
		const { realtime, controller, published } = scripted(["same"]);

		await realtime.run(controller.signal);

		expect(published).toEqual([]);
	});

	it("does not announce a write again that changed or settled already", async () => {
		const marks = ["a", "b", "c", "c"];
		const controller = new AbortController();
		const published: string[] = [];
		let current = "a";
		const realtime = boardRealtime({
			mark: () => current,
			publish: (channel) => published.push(channel),
			warn: () => {},
			intervalMs: 1,
		});
		const running = realtime.run(controller.signal);

		current = marks[1] ?? "";
		realtime.settled();
		await new Promise((resolve) => setTimeout(resolve, 15));
		current = marks[2] ?? "";
		realtime.changed();
		await new Promise((resolve) => setTimeout(resolve, 15));
		controller.abort();
		await running;

		expect(published).toEqual(["gaffer-changed"]);
	});
});

describe("boardMark", () => {
	it("moves when a task, label, comment, thread, project, flow version or owner brief is written", () => {
		const db = new Database(":memory:");

		for (const statement of migrations) {
			db.exec(statement);
		}

		const marks = [boardMark(db)];
		const step = (sql: string) => {
			db.exec(sql);
			marks.push(boardMark(db));
		};

		step(
			"INSERT INTO projects (id, prefix, name, created_at) VALUES ('p', 'ABC', 'D', 'x')",
		);
		step(
			`INSERT INTO tasks (id, project_id, number, title, position, created_at, updated_at)
			VALUES ('t', 'p', 1, 'T', 1, 'x', 'x')`,
		);
		db.exec("INSERT INTO labels (project_id, name) VALUES ('p', 'ui')");
		step("INSERT INTO task_labels (task_id, label_id) VALUES ('t', 1)");
		step(
			"INSERT INTO comments (task_id, kind, author_name, body, created_at) VALUES ('t', 'user', 'You', 'hi', 'x')",
		);
		step(
			"INSERT INTO task_threads (task_id, thread_id, preset_name, title, attached_at) VALUES ('t', 'th', 'p', 'T', 'x')",
		);
		step("UPDATE task_threads SET live_status = 'idle'");
		step(
			"INSERT INTO flow_versions (project_id, version, spec, created_at) VALUES ('p', 1, '{}', 'x')",
		);
		step(
			"INSERT INTO task_briefs (task_id, counter, state, updated_at) VALUES ('t', 1, 'queued', 'x')",
		);
		// A brief that lands in the same instant still moves the mark (ADR 0069).
		step("UPDATE task_briefs SET state = 'ready'");

		expect(new Set(marks).size).toBe(marks.length);
	});
});
