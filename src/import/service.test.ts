import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { importHandlers } from "../board/import-handlers.js";
import { type ImportPorts, Phase } from "./index.js";
import { type ImportDeps, importService } from "./service.js";
import { DEFAULT_MODELS, FlowKind } from "./types.js";

const kv = () => {
	const values = new Map<string, unknown>();

	return {
		get: async <T>(key: string) => values.get(key) as T | undefined,
		set: async (key: string, value: unknown) => {
			values.set(key, structuredClone(value));
		},
	};
};

const quietPorts = (): ImportPorts => ({
	now: () => 1000,
	sleep: async () => {},
	listThreads: async () => [],
	projectName: async () => "p",
	card: async () => null,
	output: async () => null,
	attached: () => new Set(),
	catalog: async () => ({
		available: true,
		loadError: null,
		models: ["claude-haiku-5-5", "claude-opus-5-5"],
	}),
	spawn: async () => {
		throw new Error("no spawn expected");
	},
	status: async () => "idle",
	tokens: async () => null,
	stop: async () => {},
});

const deps = (overrides: Partial<ImportDeps> = {}): ImportDeps => ({
	kv: kv(),
	ports: quietPorts,
	models: async () => DEFAULT_MODELS,
	projects: () => [],
	apply: {
		create: async () => ({ id: "t1", key: "ABC-1" }),
		attach: () => {},
		comment: () => {},
		attachedTo: () => null,
	},
	start: async () => {},
	warn: () => {},
	now: () => 1000,
	...overrides,
});

describe("import service", () => {
	it("an empty scan finishes without any analyst", async () => {
		const service = importService(deps());
		const started = await service.analyse(14);

		expect(started.candidates).toBe(0);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect((await service.last())?.analysis?.phase).toBe(Phase.Done);
	});

	it("two simultaneous requests start one analysis, not two", async () => {
		let release: () => void = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		let scans = 0;
		const service = importService(
			deps({
				ports: () => ({
					...quietPorts(),
					listThreads: async () => {
						scans += 1;
						await gate;

						return [];
					},
				}),
			}),
		);

		const first = service.analyse(14);
		const second = service.analyse(14);

		await expect(second).rejects.toThrow("a triage is already running");
		release();
		await first;
		await new Promise((resolve) => setTimeout(resolve, 0));

		expect(scans).toBe(1);
		// Once the first run is over, a new one is allowed again.
		await expect(service.analyse(14)).resolves.toBeDefined();
	});

	it("a run left over from before a restart reads as stale", async () => {
		const store = kv();

		await store.set("import:last", {
			runId: "imp_old",
			startedAt: 1,
			scan: {
				days: 14,
				scannedAt: 1,
				candidates: [],
				running: [],
				skipped: {},
			},
			analysis: { phase: Phase.Triage },
			applied: null,
			stale: false,
		});

		expect((await importService(deps({ kv: store })).last())?.stale).toBe(true);
	});

	it("starts at most 20 tasks and reports each failure", async () => {
		const service = importService(
			deps({
				start: async (key) => {
					if (key === "ABC-2") {
						throw new Error("not in todo");
					}
				},
			}),
		);

		expect(await service.start(["ABC-1", "ABC-2"])).toEqual({
			started: ["ABC-1"],
			failed: [{ key: "ABC-2", error: "not in todo" }],
		});
		await expect(
			service.start(Array.from({ length: 21 }, (_, index) => `ABC-${index}`)),
		).rejects.toThrow(/at most 20/);
	});
});

describe("import handlers", () => {
	it("refuse the all-projects tracker and unknown projects before creating anything", async () => {
		const board = createTestBoard();
		let created = 0;
		const handlers = importHandlers({
			...board.ports,
			imports: importService(
				deps({
					apply: {
						create: async () => {
							created += 1;

							return { id: "t", key: "ABC-9" };
						},
						attach: () => {},
						comment: () => {},
						attachedTo: () => null,
					},
				}),
			),
		});
		const item = {
			threadId: "thr_abc",
			title: "t",
			description: "d",
			flow: FlowKind.Code,
		};

		await expect(
			handlers.importApply({ items: [{ ...item, tracker: "all" }] }),
		).rejects.toThrow(/not "All projects"/);
		await expect(
			handlers.importApply({ items: [{ ...item, tracker: "nope" }] }),
		).rejects.toThrow();
		expect(created).toBe(0);
		expect(
			await handlers.importApply({
				items: [{ ...item, tracker: board.projectId }],
			}),
		).toEqual({
			created: [{ key: "ABC-9", threadId: "thr_abc" }],
			skipped: [],
		});
	});

	it("without the service every import call is refused", async () => {
		const board = createTestBoard();

		await expect(importHandlers(board.ports).importRun()).rejects.toThrow(
			/unavailable/,
		);
	});
});
