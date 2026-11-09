import { describe, expect, it } from "vitest";
import {
	type Analysis,
	type ApplyPorts,
	analyse,
	applyProposals,
	type Catalog,
	DEFAULT_MODELS,
	FlowKind,
	type ImportPorts,
	Phase,
	parseTriage,
	pickModel,
	scanThreads,
	selectThreads,
	type ThreadRow,
} from "./index.js";

const DAY = 86_400_000;
const NOW = 100 * DAY;

const row = (id: string, extra: Partial<ThreadRow> = {}): ThreadRow => ({
	id,
	projectId: "proj_a",
	title: `title ${id}`,
	status: "idle",
	parentThreadId: null,
	originPluginId: null,
	visibility: "visible",
	archivedAt: null,
	deletedAt: null,
	updatedAt: NOW - DAY,
	...extra,
});

describe("scan: which threads are candidates", () => {
	it("keeps idle and failed roots, lists running ones apart, skips the rest", () => {
		const selected = selectThreads(
			[
				row("thr_idle"),
				row("thr_error", { status: "error", updatedAt: NOW - 2 * DAY }),
				row("thr_active", { status: "active" }),
				row("thr_archived", { archivedAt: NOW }),
				row("thr_child", { parentThreadId: "thr_idle" }),
				row("thr_gaffer", { originPluginId: "gaffer-bb" }),
				row("thr_linked"),
				row("thr_old", { updatedAt: NOW - 30 * DAY }),
				row("thr_hidden", { visibility: "hidden" }),
			],
			{ now: NOW, days: 14, attached: new Set(["thr_linked"]) },
		);

		expect(selected.picked.map((thread) => thread.id)).toEqual([
			"thr_idle",
			"thr_error",
		]);
		expect(selected.running.map((thread) => thread.id)).toEqual(["thr_active"]);
		expect(selected.skipped).toEqual({
			child: 1,
			archived: 1,
			gaffer: 1,
			attached: 1,
			old: 1,
			hidden: 1,
		});
	});

	it("an attached thread that is running is not listed as running either", () => {
		const selected = selectThreads([row("thr_x", { status: "active" })], {
			now: NOW,
			days: 14,
			attached: new Set(["thr_x"]),
		});

		expect(selected.running).toEqual([]);
	});

	it("reads cards, project names and output tails of the candidates only", async () => {
		const world = fakeImport();
		const scan = await scanThreads(world.ports, 14);

		expect(scan.candidates.map((candidate) => candidate.id)).toEqual([
			"thr_a",
			"thr_b",
			"thr_c",
		]);
		expect(scan.candidates[0]).toMatchObject({
			bbProjectName: "Project A",
			column: "review",
			note: "almost",
			link: "@thread:thr_a",
		});
		expect(scan.candidates[0]?.excerpt.length).toBeLessThanOrEqual(1501);
		expect(scan.running).toEqual([
			{ id: "thr_run", title: "title thr_run", bbProjectName: "Project A" },
		]);
		expect(world.outputsRead).not.toContain("thr_run");
	});
});

const catalogOf =
	(table: Record<string, string[] | "down" | "auth">): Catalog =>
	async (provider) => {
		const entry = table[provider];

		if (entry === undefined || entry === "down") {
			return { available: false, loadError: null, models: [] };
		}

		return entry === "auth"
			? { available: true, loadError: "auth_required", models: [] }
			: { available: true, loadError: null, models: entry };
	};

describe("model choice by availability", () => {
	it("takes the first available model", async () => {
		const picked = await pickModel(
			DEFAULT_MODELS.cheap,
			catalogOf({
				"claude-code": ["claude-haiku-5-5"],
				codex: ["gpt-6.1-terra"],
			}),
		);

		expect(picked).toMatchObject({
			ok: true,
			choice: { provider: "claude-code", model: "claude-haiku-5-5" },
		});
	});

	it("skips an unavailable provider, an unauthorised one and a model that is not offered", async () => {
		expect(
			await pickModel(
				DEFAULT_MODELS.cheap,
				catalogOf({ "claude-code": "auth", codex: ["gpt-5.6-luna"] }),
			),
		).toMatchObject({
			ok: true,
			choice: { provider: "codex", model: "gpt-5.6-luna" },
			skipped: [
				"claude-code/claude-haiku-5-5: auth_required",
				"codex/gpt-6.1-terra: model not offered",
			],
		});
	});

	it("fails with every reason when none is available", async () => {
		const picked = await pickModel(
			DEFAULT_MODELS.strong,
			catalogOf({ "claude-code": "down" }),
		);

		expect(picked.ok).toBe(false);
		expect(!picked.ok && picked.error).toMatch(
			/none of the models is available: claude-code\/claude-opus-5-5: provider not available; codex\/gpt-6.1-sol: provider not available/,
		);
	});
});

const triageJson = (items: unknown[]) =>
	`Here is my answer:\n\`\`\`json\n${JSON.stringify({ items })}\n\`\`\``;

const item = (id: string, unfinished: string) => ({
	id,
	незавершено: unfinished,
	состояние: "X is done, Y is left",
	тип: "код",
	проектная_подсказка: "",
	уверенность: 0.7,
});

describe("stage B answer", () => {
	it("accepts one valid item per candidate", () => {
		const parsed = parseTriage(triageJson([item("thr_a", "да")]), ["thr_a"]);

		expect(parsed.ok).toBe(true);
	});

	it("rejects a wrong enum, an extra key, a missing or unknown id and prose", () => {
		expect(
			parseTriage(triageJson([item("thr_a", "maybe")]), ["thr_a"]).ok,
		).toBe(false);
		expect(
			parseTriage(triageJson([{ ...item("thr_a", "да"), extra: 1 }]), ["thr_a"])
				.ok,
		).toBe(false);
		expect(parseTriage(triageJson([]), ["thr_a"])).toEqual({
			ok: false,
			error: "the answer does not cover the candidates: missing ids thr_a",
		});
		expect(
			parseTriage(triageJson([item("thr_a", "да"), item("thr_z", "да")]), [
				"thr_a",
			]).ok,
		).toBe(false);
		expect(parseTriage("all done", ["thr_a"])).toEqual({
			ok: false,
			error: "the answer holds no JSON object",
		});
	});
});

type World = {
	triage?: string;
	proposals?: string;
	catalog?: Catalog;
};

const fakeImport = (world: World = {}) => {
	const threads = [
		row("thr_a", { updatedAt: NOW - DAY }),
		row("thr_b", { updatedAt: NOW - 2 * DAY }),
		row("thr_c", { updatedAt: NOW - 3 * DAY, status: "error" }),
		row("thr_run", { status: "active" }),
	];
	const spawned: { model: string; prompt: string }[] = [];
	const outputsRead: string[] = [];
	let time = NOW;
	const ports: ImportPorts = {
		now: () => time,
		sleep: async (ms) => {
			time += ms;
		},
		listThreads: async () => threads,
		projectName: async () => "Project A",
		card: async (_project, threadId) =>
			threadId === "thr_a" ? { column: "review", note: "almost" } : null,
		output: async (threadId) => {
			outputsRead.push(threadId);

			if (threadId === "analyst-1") {
				return (
					world.triage ??
					triageJson([
						item("thr_a", "да"),
						item("thr_b", "нет"),
						item("thr_c", "неясно"),
					])
				);
			}

			if (threadId === "analyst-2") {
				return world.proposals ?? '```json\n{"proposals":[]}\n```';
			}

			return "x".repeat(4000);
		},
		attached: () => new Set(),
		catalog:
			world.catalog ??
			catalogOf({
				"claude-code": ["claude-haiku-5-5", "claude-opus-5-5"],
			}),
		spawn: async (input) => {
			spawned.push({ model: input.model.model, prompt: input.prompt });

			return `analyst-${spawned.length}`;
		},
		status: async () => "idle",
		tokens: async (threadId) => (threadId === "analyst-1" ? 1200 : 5400),
		stop: async () => {},
	};

	return { ports, spawned, outputsRead };
};

const proposal = (id: string) => ({
	id,
	решение: "продолжить",
	проект: "GDM2",
	заголовок: `Finish ${id}`,
	описание: `Y is left. Source thread: @thread:${id}`,
	поток: "код",
});

const run = async (world: ReturnType<typeof fakeImport>) => {
	const saved: Analysis[] = [];
	const scan = await scanThreads(world.ports, 14);
	const analysis = await analyse(
		world.ports,
		scan,
		DEFAULT_MODELS,
		[],
		async (state) => {
			saved.push(structuredClone(state));
		},
	);

	return { analysis, saved };
};

describe("analysis", () => {
	it("sends only the yes and unclear threads to the strong model", async () => {
		const world = fakeImport({
			proposals: `\`\`\`json\n${JSON.stringify({ proposals: [proposal("thr_a"), proposal("thr_c")] })}\n\`\`\``,
		});
		const { analysis } = await run(world);

		expect(analysis.phase).toBe(Phase.Done);
		expect(world.spawned.map((entry) => entry.model)).toEqual([
			"claude-haiku-5-5",
			"claude-opus-5-5",
		]);
		expect(world.spawned[0]?.prompt).toContain("thr_b");
		expect(world.spawned[1]?.prompt).toContain("thr_a");
		expect(world.spawned[1]?.prompt).toContain("thr_c");
		expect(world.spawned[1]?.prompt).not.toContain("thr_b");
		expect(analysis.dropped).toBe(1);
		expect(analysis.cheap).toMatchObject({
			given: 3,
			tokens: 1200,
			threadId: "analyst-1",
		});
		expect(analysis.strong).toMatchObject({
			given: 2,
			tokens: 5400,
			threadId: "analyst-2",
		});
		expect(analysis.proposals.map((entry) => entry.id)).toEqual([
			"thr_a",
			"thr_c",
		]);
	});

	it("an invalid stage B answer stops the run before the strong model", async () => {
		const world = fakeImport({ triage: triageJson([item("thr_a", "да")]) });
		const { analysis } = await run(world);

		expect(analysis.phase).toBe(Phase.Failed);
		expect(analysis.error).toMatch(
			/^screening: the answer does not cover the candidates: missing ids thr_b, thr_c/,
		);
		expect(world.spawned).toHaveLength(1);
		expect(analysis.proposals).toEqual([]);
	});

	it("starts nothing when no model is available", async () => {
		const world = fakeImport({ catalog: catalogOf({}) });
		const { analysis } = await run(world);

		expect(analysis.phase).toBe(Phase.Failed);
		expect(analysis.error).toMatch(
			/^cheap model: none of the models is available/,
		);
		expect(world.spawned).toEqual([]);
	});

	it("checks the strong model before the cheap one runs", async () => {
		const world = fakeImport({
			catalog: catalogOf({ "claude-code": ["claude-haiku-5-5"] }),
		});
		const { analysis } = await run(world);

		expect(analysis.error).toMatch(/^strong model:/);
		expect(world.spawned).toEqual([]);
	});

	it("an invalid stage C answer gives no proposals", async () => {
		const world = fakeImport({
			proposals: '```json\n{"proposals":[{"id":"thr_a"}]}\n```',
		});
		const { analysis } = await run(world);

		expect(analysis.phase).toBe(Phase.Failed);
		expect(analysis.error).toMatch(
			/^proposals: the answer does not match the schema/,
		);
		expect(analysis.proposals).toEqual([]);
	});

	it("when every thread is finished the strong model is not asked", async () => {
		const world = fakeImport({
			triage: triageJson([
				item("thr_a", "нет"),
				item("thr_b", "нет"),
				item("thr_c", "нет"),
			]),
		});
		const { analysis } = await run(world);

		expect(analysis.phase).toBe(Phase.Done);
		expect(analysis.dropped).toBe(3);
		expect(world.spawned).toHaveLength(1);
	});
});

describe("apply", () => {
	const ports = () => {
		const created: { tracker: string; title: string }[] = [];
		const attached: { taskId: string; threadId: string }[] = [];
		const comments: string[] = [];
		const links = new Map<string, string>([["thr_done", "GDM2-1"]]);
		const apply: ApplyPorts = {
			create: async (input) => {
				created.push(input);

				return {
					id: `task-${created.length}`,
					key: `GDM2-${created.length + 10}`,
				};
			},
			attach: (taskId, threadId) => {
				attached.push({ taskId, threadId });
			},
			comment: (_taskId, body) => comments.push(body),
			attachedTo: (threadId) => links.get(threadId) ?? null,
		};

		return { apply, created, attached, comments };
	};

	it("creates the chosen tasks, links the source thread and comments, and starts nothing", async () => {
		const world = ports();
		const applied = await applyProposals(world.apply, [
			{
				threadId: "thr_a",
				tracker: "project-1",
				title: "Finish A",
				description: "Y is left",
				flow: FlowKind.Code,
			},
			{
				threadId: "thr_done",
				tracker: "project-1",
				title: "Already there",
				description: "",
				flow: FlowKind.Code,
			},
		]);

		expect(applied).toEqual({
			created: [{ key: "GDM2-11", threadId: "thr_a" }],
			skipped: [{ threadId: "thr_done", reason: "already attached to GDM2-1" }],
		});
		expect(world.attached).toEqual([{ taskId: "task-1", threadId: "thr_a" }]);
		expect(world.comments[0]).toMatch(/@thread:thr_a/);
		expect(world.comments[0]).toMatch(/Y is left/);
		// ApplyPorts has no way to start a task: starting is the separate, confirmed importStart.
		expect(Object.keys(world.apply).sort()).toEqual([
			"attach",
			"attachedTo",
			"comment",
			"create",
		]);
	});
});

describe("model lists from settings", async () => {
	const { parseModelList, parseDays } = await import("./settings.js");

	it("reads provider/model lines in order and falls back when empty or broken", () => {
		expect(
			parseModelList(
				"codex/gpt-6.1-terra\n claude-code/claude-haiku-5-5 ,",
				[],
			),
		).toEqual([
			{ provider: "codex", model: "gpt-6.1-terra" },
			{ provider: "claude-code", model: "claude-haiku-5-5" },
		]);
		expect(parseModelList("", DEFAULT_MODELS.strong)).toEqual(
			DEFAULT_MODELS.strong,
		);
		expect(parseModelList("nonsense\n/x\ny/", DEFAULT_MODELS.cheap)).toEqual(
			DEFAULT_MODELS.cheap,
		);
		expect(parseDays(7)).toBe(7);
		expect(parseDays(0)).toBe(14);
		expect(parseDays(null)).toBe(14);
	});
});
