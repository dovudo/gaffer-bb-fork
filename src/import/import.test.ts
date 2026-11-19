import { describe, expect, it } from "vitest";
import {
	type Catalog,
	DEFAULT_MODELS,
	type ImportPorts,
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

type World = {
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
