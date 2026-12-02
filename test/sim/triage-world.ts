import { createTask } from "../../src/board/create.js";
import {
	triageProjects,
	triageTaskSources,
} from "../../src/board/triage-tasks.js";
import type { ThreadRow } from "../../src/import/index.js";
import { briefInput } from "../../src/intake/fixtures.js";
import type { Message } from "../../src/notify/index.js";
import {
	type TriageDeps,
	type TriagePorts,
	triageService,
	Verdict,
} from "../../src/triage/index.js";
import type { E2e } from "./e2e-world.js";

export const BB_PROJECT = "bb-project-1";
const HAIKU = "claude-haiku-5-5";
const OPUS = "claude-opus-5-5";

export const cheapText = (verdict: Record<string, Verdict>, refs: string[]) =>
	`\`\`\`json\n${JSON.stringify({
		items: refs.map((ref) => ({
			ref,
			verdict: verdict[ref] ?? Verdict.Finished,
			stoppedAt: `where ${ref} stopped`,
			evidence: `evidence for ${ref}`,
		})),
	})}\n\`\`\``;

export const proposalText = (ref: string, over: Record<string, unknown> = {}) =>
	`\`\`\`json\n${JSON.stringify({
		ref,
		summary: `Stopped part way in ${ref}; the last checks are left`,
		plan: ["Read the log", "Fix the failing step", "Run the check again"],
		project: null,
		brief: { ...briefInput(), title: `Finish ${ref}` },
		...over,
	})}\n\`\`\``;

export const badBrief = () => ({
	...briefInput(),
	contract: { ...briefInput().contract, criteria: [] },
});

// One-click triage over a sim world: bb threads outside Gaffer are the test's list, the cheap and the strong
// model are scripted (they answer from the prompt they were given), the Gaffer side is the real store and engine.
// `extra` adds the Hermes half (ADR 0071) and the Linear half (ADR 0073).
export const triageHarness = (
	w: E2e,
	extra: Pick<TriageDeps, "hermes" | "hermesEnabled" | "linear"> = {},
) => {
	const threads: ThreadRow[] = [];
	const bbProject = new Map<string, string>();
	const tails = new Map<string, string>();
	const gafferThreadTime = new Map<string, number>();
	const analysts = new Map<string, { model: string; prompt: string }>();
	const prompts = {
		cheap: [] as string[],
		strong: new Map<string, string[]>(),
	};
	const digests: Message[] = [];
	const script = {
		verdicts: {} as Record<string, Verdict>,
		strong: (ref: string, _attempt: number): string => proposalText(ref),
		cheapRaw: null as null | (() => string),
		// The bb projects that exist; a thread in another one has no Gaffer project.
		noModels: false,
	};
	const refsIn = (prompt: string) =>
		[...prompt.matchAll(/"ref": "([^"]+)"/g)].map((match) => match[1] ?? "");
	const reply = (analyst: { model: string; prompt: string }) => {
		if (analyst.model === HAIKU) {
			prompts.cheap.push(analyst.prompt);

			return script.cheapRaw
				? script.cheapRaw()
				: cheapText(script.verdicts, refsIn(analyst.prompt));
		}

		const ref = refsIn(analyst.prompt)[0] ?? "";
		const seen = prompts.strong.get(ref) ?? [];

		prompts.strong.set(ref, [...seen, analyst.prompt]);

		return script.strong(ref, seen.length);
	};
	let spawned = 0;
	const ports = (): TriagePorts => ({
		now: () => w.world.now,
		sleep: async () => {},
		listThreads: async () => threads,
		projectName: async (id) => `bb ${id}`,
		card: async () => null,
		output: async (threadId) => {
			const analyst = analysts.get(threadId);

			return analyst
				? reply(analyst)
				: (tails.get(threadId) ?? "output of the thread");
		},
		attached: () =>
			new Set(
				w.store
					.listTasks()
					.flatMap((task) => w.store.listTaskThreads(task.id))
					.map((link) => link.threadId),
			),
		catalog: async () => ({
			available: !script.noModels,
			loadError: null,
			models: [HAIKU, OPUS],
		}),
		spawn: async ({ model, prompt }) => {
			spawned += 1;
			analysts.set(`analyst-${spawned}`, { model: model.model, prompt });

			return `analyst-${spawned}`;
		},
		status: async () => "idle",
		tokens: async () => null,
		stop: async () => {},
		tasks: () => triageTaskSources(w.boardPorts),
		thread: async (threadId) => {
			const info = w.fake.infos.get(threadId);

			return info
				? {
						status: info.status,
						updatedAt: gafferThreadTime.get(threadId) ?? 0,
					}
				: null;
		},
		projects: () => triageProjects(w.boardPorts),
	});
	const service = triageService({
		kv: (() => {
			const values = new Map<string, unknown>();

			return {
				get: async <T>(key: string) => values.get(key) as T | undefined,
				set: async (key: string, value: unknown) => {
					values.set(key, structuredClone(value));
				},
			};
		})(),
		store: w.store,
		ports,
		models: async () => ({
			cheap: [{ provider: "claude-code", model: HAIKU }],
			strong: [{ provider: "claude-code", model: OPUS }],
		}),
		days: async () => 14,
		createTask: async (input) => {
			const detail = await createTask(w.boardPorts, {
				...input,
				status: "backlog",
			});
			const task = w.store.getTaskByKey(detail.task.key);

			if (!task) {
				throw new Error("created task not found");
			}

			return { id: task.id, key: task.key };
		},
		notify: async (message) => {
			digests.push(message);
		},
		warn: (message) => w.warns.push(message),
		now: () => w.world.now,
		newId: (() => {
			let next = 0;

			return () => {
				next += 1;

				return `${next}`;
			};
		})(),
		...extra,
	});

	w.boardPorts.triage = service;

	return {
		service,
		prompts,
		digests,
		script,
		analysts,
		spawnedCount: () => spawned,
		// An outside thread of a bb project (the first world project by default).
		outside: (
			id: string,
			extra: Partial<ThreadRow> & { tail?: string } = {},
		) => {
			const { tail, ...row } = extra;

			threads.push({
				id,
				projectId: row.projectId ?? BB_PROJECT,
				title: `title ${id}`,
				status: "idle",
				parentThreadId: null,
				originPluginId: null,
				visibility: "visible",
				archivedAt: null,
				deletedAt: null,
				updatedAt: w.world.now - 1000,
				...row,
			});
			bbProject.set(id, row.projectId ?? BB_PROJECT);
			tails.set(id, tail ?? `the end of ${id}`);
		},
		touch: (id: string, updatedAt: number) => {
			const row = threads.find((item) => item.id === id);

			if (row) {
				row.updatedAt = updatedAt;
			}
		},
		gafferThreadTime,
		// The click, then the background run to its end.
		run: async () => {
			await w.board.triageStart();

			for (let turn = 0; turn < 500; turn += 1) {
				const run = await service.last();

				if (run && (run.phase === "done" || run.phase === "failed")) {
					return w.board.triageRun();
				}

				await new Promise((resolve) => setTimeout(resolve, 0));
			}

			throw new Error("the triage did not finish");
		},
	};
};

export type Harness = ReturnType<typeof triageHarness>;
