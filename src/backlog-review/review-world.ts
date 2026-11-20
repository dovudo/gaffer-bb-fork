import { Stage } from "../store/index.js";
import { openDatabase, openStore } from "../store/test-db.js";
import { fakeThreads } from "../threads/index.js";
import { createBacklogReview } from "./service.js";
import { type Gathered, ReviewMode } from "./types.js";

const DAY_MS = 24 * 60 * 60_000;
export const START = Date.parse("2026-11-20T08:00:00.000Z");
export const days = (count: number) => count * DAY_MS;

export const flush = async () => {
	for (let turn = 0; turn < 20; turn += 1) {
		await new Promise((resolve) => setImmediate(resolve));
	}
};

// A store with two projects, a fake bb, a fake KV and a clock, for the backlog review (ADR 0079). Tests only.
export const reviewWorld = () => {
	const db = openDatabase();
	const store = openStore(db);
	const fake = fakeThreads();
	const kvData = new Map<string, unknown>();
	const state = { now: START, mode: ReviewMode.Weekly };
	const cancelled: { taskId: string; comment: string }[] = [];
	const projects = ["TP", "OPS"].map((prefix) =>
		store.createProject({ prefix, name: prefix }),
	);

	fake.catalogs.set("claude-code", {
		available: true,
		loadError: null,
		models: ["claude-sonnet-5-5"],
	});

	// A backlog task made `age` days before START.
	const task = (projectIndex: number, title: string, age: number) => {
		const made = store.createTask({
			projectId: projects[projectIndex]?.id ?? "",
			title,
		});

		db.prepare("UPDATE tasks SET created_at = ? WHERE id = ?").run(
			new Date(START - days(age)).toISOString(),
			made.id,
		);

		return made;
	};

	const gather = async (
		projectId: string,
		taskIds: string[],
	): Promise<Gathered> => ({
		project: { id: projectId, prefix: "TP", name: "TP" },
		place: {
			bbProjectId: "bb-1",
			directory: "/repo",
			machineId: null,
			hidden: true,
		},
		items: taskIds.flatMap((taskId) => {
			const one = store.getTaskById(taskId);

			return one
				? [
						{
							taskId,
							key: one.key,
							title: one.title,
							description: "",
							ageDays: 9,
							labels: [],
							linear: null,
						},
					]
				: [];
		}),
	});

	const review = createBacklogReview({
		store,
		threads: fake.threads,
		kv: {
			get: async (key) => kvData.get(key),
			set: async (key, value) => {
				kvData.set(key, value);
			},
		},
		reviewable: () => true,
		gather,
		mode: async () => state.mode,
		cancel: async (taskId, comment) => {
			cancelled.push({ taskId, comment });
			store.setStage(taskId, Stage.Canceled);
		},
		now: () => state.now,
		warn: () => {},
		changed: () => {},
	});

	const tick = async () => {
		review.tick();
		await flush();
	};

	return { db, store, fake, state, cancelled, projects, task, review, tick };
};
