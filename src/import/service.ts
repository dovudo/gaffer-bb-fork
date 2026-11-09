import {
	type Applied,
	type ApplyItem,
	type ApplyPorts,
	applyProposals,
} from "./apply.js";
import type { ProjectHint } from "./prompts.js";
import {
	type Analysis,
	analyse,
	type ImportPorts,
	Phase,
	scanThreads,
} from "./run.js";
import type { ImportModels, Scan } from "./types.js";

export type ImportRun = {
	runId: string;
	startedAt: number;
	scan: Scan;
	analysis: Analysis | null;
	applied: Applied | null;
	// Set when the plugin restarted during the run, so it will never finish.
	stale: boolean;
};

export type Kv = {
	get: <T>(key: string) => Promise<T | undefined>;
	set: (key: string, value: unknown) => Promise<void>;
};

export type ImportDeps = {
	kv: Kv;
	// A fresh port set per scan (its kanban reads are cached for that scan).
	ports: () => ImportPorts;
	models: () => Promise<ImportModels>;
	projects: () => ProjectHint[];
	apply: ApplyPorts;
	start: (key: string) => Promise<void>;
	warn: (message: string) => void;
	now: () => number;
};

const LAST = "import:last";
export const MAX_START = 20;

const busy = (run: ImportRun | undefined) =>
	run?.analysis &&
	run.analysis.phase !== Phase.Done &&
	run.analysis.phase !== Phase.Failed;

export const importService = (deps: ImportDeps) => {
	const live = new Set<string>();
	// Set before the first await: two calls that arrive before the first run is saved would otherwise both pass the check.
	let starting = false;
	const save = (run: ImportRun) => deps.kv.set(LAST, run);

	const last = async (): Promise<ImportRun | null> => {
		const run = await deps.kv.get<ImportRun>(LAST);

		if (!run) {
			return null;
		}

		return { ...run, stale: Boolean(busy(run)) && !live.has(run.runId) };
	};

	return {
		scan: (days: number) => scanThreads(deps.ports(), days),
		last,
		// Stage A again, then B and C in the background; the person polls `last`.
		analyse: async (days: number) => {
			if (starting || live.size > 0) {
				throw new Error("Gaffer: a triage is already running");
			}

			starting = true;

			try {
				const current = await last();

				if (current && busy(current) && !current.stale) {
					throw new Error("Gaffer: a triage is already running");
				}

				const ports = deps.ports();
				const scan = await scanThreads(ports, days);
				const run: ImportRun = {
					runId: `imp_${deps.now().toString(36)}`,
					startedAt: deps.now(),
					scan,
					analysis: null,
					applied: null,
					stale: false,
				};

				await save(run);
				live.add(run.runId);

				const models = await deps.models();

				void analyse(ports, scan, models, deps.projects(), async (analysis) => {
					run.analysis = analysis;
					await save(run);
				})
					.catch((error: unknown) => {
						deps.warn(`import ${run.runId}: ${String(error)}`);
					})
					.finally(() => live.delete(run.runId));

				return { runId: run.runId, candidates: scan.candidates.length };
			} finally {
				starting = false;
			}
		},
		apply: async (items: readonly ApplyItem[]) => {
			const applied = await applyProposals(deps.apply, items);
			const run = await deps.kv.get<ImportRun>(LAST);

			if (run) {
				const before = run.applied ?? { created: [], skipped: [] };

				await save({
					...run,
					applied: {
						created: [...before.created, ...applied.created],
						skipped: [...before.skipped, ...applied.skipped],
					},
				});
			}

			return applied;
		},
		// The separate, confirmed bulk start: the ordinary `start` action of each task.
		start: async (keys: readonly string[]) => {
			if (keys.length > MAX_START) {
				throw new Error(`Gaffer: at most ${MAX_START} tasks at a time`);
			}

			const started: string[] = [];
			const failed: { key: string; error: string }[] = [];

			for (const key of keys) {
				try {
					await deps.start(key);
					started.push(key);
				} catch (error) {
					failed.push({
						key,
						error: error instanceof Error ? error.message : String(error),
					});
				}
			}

			return { started, failed };
		},
	};
};

export type ImportService = ReturnType<typeof importService>;
