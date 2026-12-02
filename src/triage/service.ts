import { HermesPhase } from "../hermes/index.js";
import { pickModel } from "../import/index.js";
import { SyncPhase } from "../sync/index.js";
import type { TriageDeps } from "./deps.js";
import { gather } from "./gather.js";
import { newRun, runTriage } from "./run.js";
import { MAX_PROPOSALS, Phase, SourceKind, type TriageRun } from "./types.js";

const LAST = "triage:last";
// Why Run is off while a search goes (the confirmation shows it).
export const RUNNING = "поиск незаконченного уже идёт";

// Either half still goes.
const busy = (run: TriageRun | undefined) =>
	run !== undefined &&
	((run.phase !== Phase.Done && run.phase !== Phase.Failed) ||
		run.hermes?.phase === HermesPhase.Running ||
		run.linear?.phase === SyncPhase.Running);

export type Preview = {
	days: number;
	total: number;
	inGaffer: number;
	outside: number;
	unchanged: number;
	running: number;
	cheap: string | null;
	strong: string | null;
	maxProposals: number;
	// Why a run cannot start (no model, one already running); null when it can.
	problem: string | null;
	// A run already goes: nothing can start.
	busy: boolean;
	// The run has a Hermes half (ADR 0071): it goes on without models or threads.
	hermes: boolean;
	// The run has a Linear half (ADR 0073), the same way.
	linear: boolean;
};

export const triageService = (deps: TriageDeps) => {
	const live = new Set<string>();
	// Set before the first await: two clicks that arrive before the first run is saved would both pass the check.
	let starting = false;
	const save = (run: TriageRun) => deps.kv.set(LAST, run);
	const activeHermes = async () =>
		deps.hermes && ((await deps.hermesEnabled?.()) ?? true)
			? deps.hermes
			: undefined;

	const last = async (): Promise<TriageRun | null> => {
		const run = await deps.kv.get<TriageRun>(LAST);

		return run
			? {
					...run,
					hermes: run.hermes ?? null,
					linear: run.linear ?? null,
					stale: busy(run) && !live.has(run.runId),
				}
			: null;
	};

	return {
		last,
		// What a click would run: counts from a model-free scan and the models that would be used.
		preview: async (): Promise<Preview> => {
			const ports = deps.ports();
			const days = await deps.days();
			const models = await deps.models();
			const cheap = await pickModel(models.cheap, ports.catalog);
			const strong = await pickModel(models.strong, ports.catalog);
			const gathered = await gather(ports, deps.store, days);
			const current = await last();
			const inGaffer = gathered.sources.filter(
				(source) => source.kind === SourceKind.Task,
			).length;
			const name = (picked: typeof cheap) =>
				picked.ok ? `${picked.choice.provider}/${picked.choice.model}` : null;
			const going =
				(current !== null && busy(current) && !current.stale) || live.size > 0;
			const problem = going
				? RUNNING
				: !cheap.ok
					? `дешёвая модель: ${cheap.error}`
					: !strong.ok
						? `сильная модель: ${strong.error}`
						: null;

			return {
				days,
				total: gathered.sources.length,
				inGaffer,
				outside: gathered.sources.length - inGaffer,
				unchanged: gathered.skipped,
				running: gathered.running,
				cheap: name(cheap),
				strong: name(strong),
				maxProposals: MAX_PROPOSALS,
				problem,
				busy: going,
				hermes: (await activeHermes()) !== undefined,
				linear: deps.linear !== undefined,
			};
		},
		// The one click: returns at once, the run goes on in the background and the person polls `last`.
		start: async (): Promise<{ runId: string }> => {
			if (starting || live.size > 0) {
				throw new Error(`Gaffer: ${RUNNING}`);
			}

			starting = true;

			try {
				const current = await last();

				if (current && busy(current) && !current.stale) {
					throw new Error(`Gaffer: ${RUNNING}`);
				}

				const hermes = await activeHermes();
				const run = newRun(
					deps,
					`trg_${deps.newId()}`,
					await deps.days(),
					hermes !== undefined,
				);

				await save(run);
				live.add(run.runId);

				const threads = runTriage(deps, run, save).catch(
					async (error: unknown) => {
						deps.warn(`triage ${run.runId}: ${String(error)}`);
						run.phase = Phase.Failed;
						run.error = error instanceof Error ? error.message : String(error);
						run.finishedAt = deps.now();
						await save(run).catch(() => {});
					},
				);
				// Both halves change the same run, so each save keeps the other's progress.
				const hermesWork =
					hermes && run.hermes
						? hermes(run.hermes, () => save(run)).catch((error) =>
								deps.warn(`triage ${run.runId} hermes: ${String(error)}`),
							)
						: Promise.resolve();

				const linear =
					deps.linear && run.linear
						? deps
								.linear(run.linear, () => save(run))
								.catch((error) =>
									deps.warn(`triage ${run.runId} linear: ${String(error)}`),
								)
						: Promise.resolve();

				void Promise.all([threads, hermesWork, linear]).finally(() =>
					live.delete(run.runId),
				);

				return { runId: run.runId };
			} finally {
				starting = false;
			}
		},
	};
};

export type TriageService = ReturnType<typeof triageService>;
