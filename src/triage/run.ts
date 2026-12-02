import { newHermesPart } from "../hermes/index.js";
import { each, pickModel } from "../import/index.js";
import { TriageVerdict } from "../store/index.js";
import { newSyncPart } from "../sync/index.js";
import { batchesOf, triageBatch } from "./cheap.js";
import type { TriageDeps } from "./deps.js";
import { digestMessage } from "./digest.js";
import { gather } from "./gather.js";
import { proposeFor } from "./strong.js";
import {
	MAX_PROPOSALS,
	Phase,
	PROPOSAL_WIDTH,
	type Source,
	SourceKind,
	type TriageItem,
	type TriageRun,
	Verdict,
} from "./types.js";
import { pickProject, writeProposal } from "./write.js";

export type Save = (run: TriageRun) => Promise<void>;

const modelName = (choice: { provider: string; model: string }) =>
	`${choice.provider}/${choice.model}`;

// Tasks first, then the most recently changed.
export const byValue = (left: Source, right: Source) =>
	Number(right.kind === SourceKind.Task) -
		Number(left.kind === SourceKind.Task) || right.updatedAt - left.updatedAt;

export const newRun = (
	deps: TriageDeps,
	runId: string,
	days: number,
	hermes: boolean,
): TriageRun => ({
	runId,
	startedAt: deps.now(),
	finishedAt: null,
	phase: Phase.Models,
	error: null,
	days,
	cheap: null,
	strong: null,
	total: 0,
	checked: 0,
	counts: {
		finished: 0,
		unfinished: 0,
		unclear: 0,
		skipped: 0,
		errors: 0,
		overCap: 0,
	},
	proposals: [],
	unclear: [],
	noProject: [],
	errors: [],
	stale: false,
	hermes: hermes ? newHermesPart() : null,
	linear: deps.linear ? newSyncPart() : null,
});

const markOf = (deps: TriageDeps, source: Source, verdict: TriageVerdict) =>
	deps.store.putTriageMark({
		sourceId: source.id,
		kind: source.kind,
		sourceUpdatedAt: source.updatedAt,
		verdict,
		proposalId: null,
		checkedAt: deps.now(),
	});

// scan → cheap triage → strong proposals → write; a digest at the end. Nothing here touches a source thread.
export const runTriage = async (
	deps: TriageDeps,
	run: TriageRun,
	save: Save,
): Promise<TriageRun> => {
	const ports = deps.ports();
	const fail = async (error: string) => {
		run.phase = Phase.Failed;
		run.error = error;
		run.finishedAt = deps.now();
		await save(run);

		return run;
	};
	const models = await deps.models();
	const cheap = await pickModel(models.cheap, ports.catalog);
	const strong = await pickModel(models.strong, ports.catalog);

	if (!cheap.ok) {
		return fail(`cheap model: ${cheap.error}`);
	}

	if (!strong.ok) {
		return fail(`strong model: ${strong.error}`);
	}

	run.cheap = modelName(cheap.choice);
	run.strong = modelName(strong.choice);
	run.phase = Phase.Scanning;
	await save(run);

	const gathered = await gather(ports, deps.store, run.days);

	run.counts.skipped = gathered.skipped;
	run.total = gathered.sources.length;
	run.phase = Phase.Triage;
	await save(run);

	const bySource = new Map(
		gathered.sources.map((source) => [source.ref, source]),
	);
	const verdicts = new Map<string, TriageItem>();

	for (const batch of batchesOf(gathered.sources)) {
		const answered = await triageBatch(ports, cheap.choice, batch);

		run.checked += batch.length;

		if (answered.ok) {
			for (const item of answered.items) {
				verdicts.set(item.ref, item);
				run.counts[item.verdict] += 1;
			}
		} else {
			run.counts.errors += batch.length;
			run.errors.push(answered.error);
		}

		await save(run);
	}

	const wanted: Source[] = [];

	for (const [ref, item] of verdicts) {
		const source = bySource.get(ref) as Source;

		if (item.verdict === Verdict.Finished) {
			markOf(deps, source, TriageVerdict.Finished);
		} else if (
			item.verdict === Verdict.Unfinished ||
			source.kind === SourceKind.Task
		) {
			wanted.push(source);
		} else {
			markOf(deps, source, TriageVerdict.Unclear);
			run.unclear.push({
				ref,
				title: source.title,
				kind: source.kind,
				state: item.stoppedAt,
				link: source.link,
			});
		}
	}

	wanted.sort(byValue);
	run.counts.overCap = Math.max(0, wanted.length - MAX_PROPOSALS);
	run.phase = Phase.Proposals;
	await save(run);

	const chosen = wanted.slice(0, MAX_PROPOSALS);
	const order = new Map<string, number>();
	const projects = ports.projects();

	await each(
		chosen,
		async (source) => {
			const item = verdicts.get(source.ref) as TriageItem;
			const linked =
				source.kind === SourceKind.Thread
					? projects.filter(
							(project) => project.bbProjectId === source.bbProjectId,
						)
					: [];

			if (source.kind === SourceKind.Thread && linked.length === 0) {
				run.noProject.push({
					threadId: source.id,
					title: source.title,
					bbProjectId: source.bbProjectId,
					bbProjectName: source.bbProjectName,
				});

				return;
			}

			const proposed = await proposeFor(
				ports,
				strong.choice,
				source,
				item,
				linked.map((project) => ({
					prefix: project.prefix,
					name: project.name,
				})),
			);

			if (!proposed.ok) {
				run.counts.errors += 1;
				run.errors.push(proposed.error);

				return;
			}

			try {
				const written = await writeProposal(
					deps,
					run.runId,
					source,
					item,
					proposed.answer,
					pickProject(linked, proposed.answer.project),
				);

				order.set(written.proposalId, chosen.indexOf(source));
				run.proposals.push({
					proposalId: written.proposalId,
					taskKey: written.taskKey,
					title: proposed.answer.brief.title,
					summary: proposed.answer.summary,
					kind: source.kind,
				});
			} catch (error) {
				run.counts.errors += 1;
				run.errors.push(
					`${source.ref}: ${error instanceof Error ? error.message : String(error)}`,
				);
			}

			await save(run);
		},
		PROPOSAL_WIDTH,
	);

	run.proposals.sort(
		(left, right) =>
			(order.get(left.proposalId) ?? 0) - (order.get(right.proposalId) ?? 0),
	);
	run.phase = Phase.Done;
	run.finishedAt = deps.now();
	await save(run);

	if (run.proposals.length > 0) {
		await deps
			.notify(digestMessage(run.proposals.map((item) => item.taskKey)))
			.catch((error: unknown) =>
				deps.warn(`triage ${run.runId}: digest not sent: ${String(error)}`),
			);
	}

	return run;
};
