import { createE2e, type E2e } from "./e2e-world.js";
import { OPS_V4 } from "./wait-world.js";

export const MIN = 60_000;

export type QueueWorld = {
	w: E2e;
	// A task of the first project (ABC) in the backlog.
	task: (title: string, priority?: string) => string;
	// A task of another project with its own settings.
	other: (prefix: string, settings?: Record<string, unknown>) => OtherProject;
	// A person drags the task into To start, then the engine settles.
	drag: (key: string) => Promise<void>;
	// The same drag without letting the engine run.
	dragOnly: (key: string) => Promise<void>;
	row: (key: string) => Promise<{
		stage: string;
		queue?: { position: number | null; reason: string } | null | undefined;
	}>;
	// A person's click on a button of the task's pinned flow, then the engine settles.
	press: (key: string, effect: string) => Promise<{ ok: boolean }>;
	// A person drags the task to a stage, then the engine settles.
	moveTo: (key: string, stage: string) => Promise<void>;
	// The task reaches done (its blockers are released, its slot is free), then the engine settles.
	finish: (key: string) => Promise<void>;
	// How many builder threads Gaffer started in all.
	builders: () => number;
	// Keys in each stage.
	stages: () => Record<string, string>;
};

export type OtherProject = {
	projectId: string;
	task: (title: string) => string;
};

// The no-git operations flow (ADR 0059): a task that starts goes to `working` and stays there until a person
// or the test moves it on; the queue is on, with the global limit given.
export const queueWorld = async (
	options: {
		settings?: Record<string, unknown>;
		maxTotal?: number;
		flow?: URL;
		sources?: Record<string, string[]>;
		rules?: boolean;
	} = {},
): Promise<QueueWorld> => {
	const w = createE2e({
		...(options.rules ? { rules: true } : {}),
		flow: options.flow ?? OPS_V4,
		queue: { maxTotal: options.maxTotal ?? 4 },
		...(options.sources ? { sources: options.sources } : {}),
		settings: { delivery: "merge", autoApprove: "off", ...options.settings },
	});

	// The notifier only records where tasks stand on its first pass; start from an empty board.
	await w.pass();

	let counter = 0;
	const created = (projectId: string, title: string, priority?: string) => {
		counter += 1;
		const task = w.store.createTask({
			projectId,
			title: `${title} ${counter}`,
			...(priority ? { priority } : {}),
		});

		return task.key;
	};
	const dragOnly = async (key: string) => {
		await w.board.move({ key, version: 1, to: "todo" });
	};

	return {
		w,
		task: (title, priority) => created(w.project.id, title, priority),
		other: (prefix, settings = {}) => {
			const project = w.store.createProject({
				prefix,
				name: prefix,
				bbProjectId: `bb-${prefix}`,
			});

			w.store.updateSettings(project.id, {
				...w.store.getSettings(w.project.id),
				...settings,
			});

			return {
				projectId: project.id,
				task: (title) => created(project.id, title),
			};
		},
		dragOnly,
		drag: async (key) => {
			await dragOnly(key);
			await w.settle();
		},
		row: async (key) => {
			const rows = await w.board.board({ trackerId: w.taskOf(key).projectId });
			const found = rows.find((item) => item.key === key);

			if (!found) {
				throw new Error(`no row ${key}`);
			}

			return found;
		},
		press: async (key, effect) => {
			try {
				await w.board.runAction({ key, version: 1, effect });
				await w.settle();

				return { ok: true };
			} catch {
				await w.settle();

				return { ok: false };
			}
		},
		moveTo: async (key, stage) => {
			await w.board.move({ key, version: 1, to: stage });
			await w.settle();
		},
		finish: async (key) => {
			w.v.fake.hooks.finish(w.coreOf(key).id, "done");
			await w.settle();
		},
		builders: () => w.fake.spawned.length,
		stages: () =>
			Object.fromEntries(
				w.store.listTasks().map((task) => [task.key, w.stageOf(task.key)]),
			),
	};
};
