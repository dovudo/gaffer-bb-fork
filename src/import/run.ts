import {
	candidateOf,
	runningOf,
	scanOf,
	selectThreads,
	tail,
} from "./candidates.js";
import { type Catalog, pickModel } from "./models.js";
import {
	EXTENDED_CHARS,
	type ProjectHint,
	proposalPrompt,
	triagePrompt,
} from "./prompts.js";
import {
	needsAnalysis,
	type ProposalItem,
	parseProposals,
	parseTriage,
	type TriageItem,
} from "./schemas.js";
import type {
	Candidate,
	Card,
	ImportModels,
	ModelChoice,
	Scan,
	ThreadRow,
} from "./types.js";

export type ImportPorts = {
	now: () => number;
	sleep: (ms: number) => Promise<void>;
	listThreads: () => Promise<ThreadRow[]>;
	projectName: (bbProjectId: string) => Promise<string>;
	card: (bbProjectId: string, threadId: string) => Promise<Card | null>;
	output: (threadId: string) => Promise<string | null>;
	// Threads attached to any Gaffer task.
	attached: () => ReadonlySet<string>;
	catalog: Catalog;
	// Starts one analyst thread; where it runs is the adapter's business.
	spawn: (input: {
		model: ModelChoice;
		title: string;
		prompt: string;
	}) => Promise<string>;
	status: (threadId: string) => Promise<string>;
	tokens: (threadId: string) => Promise<number | null>;
	stop: (threadId: string) => Promise<void>;
};

export const POLL_MS = 5000;
export const ANALYST_TIMEOUT_MS = 20 * 60_000;

const each = async <Item, Out>(
	items: readonly Item[],
	work: (item: Item) => Promise<Out>,
	width = 6,
): Promise<Out[]> => {
	const out: Out[] = new Array(items.length);
	let next = 0;
	const lane = async () => {
		while (next < items.length) {
			const index = next;

			next += 1;
			out[index] = await work(items[index] as Item);
		}
	};

	await Promise.all(
		Array.from({ length: Math.min(width, items.length) }, lane),
	);

	return out;
};

// Stage A, no model: candidates from bb, running threads apart.
export const scanThreads = async (
	ports: ImportPorts,
	days: number,
): Promise<Scan> => {
	const now = ports.now();
	const selected = selectThreads(await ports.listThreads(), {
		now,
		days,
		attached: ports.attached(),
	});
	const names = new Map<string, Promise<string>>();
	const nameOf = (id: string) => {
		const known = names.get(id);

		if (known) {
			return known;
		}

		const asked = ports.projectName(id).catch(() => id);

		names.set(id, asked);

		return asked;
	};
	const candidates = await each(selected.picked, async (thread) =>
		candidateOf(thread, {
			projectName: await nameOf(thread.projectId),
			card: await ports.card(thread.projectId, thread.id).catch(() => null),
			output: await ports.output(thread.id).catch(() => null),
		}),
	);
	const running = await each(selected.running, async (thread) =>
		runningOf(thread, await nameOf(thread.projectId)),
	);

	return scanOf(days, now, candidates, running, selected.skipped);
};

export type Stage = {
	provider: string;
	model: string;
	threadId: string | null;
	// Total tokens the analyst thread reported, when bb reports them.
	tokens: number | null;
	// Candidates the stage was given.
	given: number;
};

export enum Phase {
	Models = "models",
	Triage = "triage",
	Proposals = "proposals",
	Done = "done",
	Failed = "failed",
}

export type Analysis = {
	phase: Phase;
	error: string | null;
	cheap: Stage | null;
	strong: Stage | null;
	triage: TriageItem[];
	// Candidates stage B dropped as finished or empty.
	dropped: number;
	proposals: ProposalItem[];
};

const waitIdle = async (ports: ImportPorts, threadId: string) => {
	const deadline = ports.now() + ANALYST_TIMEOUT_MS;

	while (ports.now() < deadline) {
		const status = await ports.status(threadId).catch(() => "unknown");

		if (status === "idle") {
			return null;
		}

		if (status === "error") {
			return `the analyst thread ${threadId} failed`;
		}

		await ports.sleep(POLL_MS);
	}

	await ports.stop(threadId).catch(() => {});

	return `the analyst thread ${threadId} did not finish in ${ANALYST_TIMEOUT_MS / 60_000} minutes`;
};

// Runs one analyst: spawn, wait, read. Returns its answer or why there is none.
const ask = async (
	ports: ImportPorts,
	stage: Stage,
	title: string,
	prompt: string,
	report: (stage: Stage) => Promise<void>,
): Promise<{ text: string | null } | { error: string }> => {
	let threadId: string;

	try {
		threadId = await ports.spawn({
			model: { provider: stage.provider, model: stage.model },
			title,
			prompt,
		});
	} catch (error) {
		return {
			error: `could not start ${stage.provider}/${stage.model}: ${error instanceof Error ? error.message : String(error)}`,
		};
	}

	stage.threadId = threadId;
	await report(stage);

	const failed = await waitIdle(ports, threadId);

	stage.tokens = await ports.tokens(threadId).catch(() => null);
	await report(stage);

	return failed ? { error: failed } : { text: await ports.output(threadId) };
};

const stageOf = (choice: ModelChoice, given: number): Stage => ({
	...choice,
	threadId: null,
	tokens: null,
	given,
});

// Stages B and C. Both models are picked before anything starts; an invalid answer stops the run.
export const analyse = async (
	ports: ImportPorts,
	scan: Scan,
	models: ImportModels,
	projects: readonly ProjectHint[],
	save: (analysis: Analysis) => Promise<void>,
): Promise<Analysis> => {
	const state: Analysis = {
		phase: Phase.Models,
		error: null,
		cheap: null,
		strong: null,
		triage: [],
		dropped: 0,
		proposals: [],
	};
	const fail = async (error: string) => {
		state.phase = Phase.Failed;
		state.error = error;
		await save(state);

		return state;
	};
	const cheap = await pickModel(models.cheap, ports.catalog);
	const strong = await pickModel(models.strong, ports.catalog);

	if (!cheap.ok) {
		return fail(`cheap model: ${cheap.error}`);
	}

	if (!strong.ok) {
		return fail(`strong model: ${strong.error}`);
	}

	const { candidates } = scan;

	state.cheap = stageOf(cheap.choice, candidates.length);
	state.phase = Phase.Triage;
	await save(state);

	if (candidates.length === 0) {
		state.phase = Phase.Done;
		await save(state);

		return state;
	}

	const ids = candidates.map((candidate) => candidate.id);
	const triaged = await ask(
		ports,
		state.cheap,
		`Gaffer · unfinished-thread triage: screening (${candidates.length})`,
		triagePrompt(candidates),
		() => save(state),
	);

	if ("error" in triaged) {
		return fail(`screening: ${triaged.error}`);
	}

	const triage = parseTriage(triaged.text, ids);

	if (!triage.ok) {
		return fail(`screening: ${triage.error}`);
	}

	state.triage = triage.value.items;

	const kept = needsAnalysis(triage.value.items);

	state.dropped = candidates.length - kept.length;
	state.strong = stageOf(strong.choice, kept.length);
	state.phase = Phase.Proposals;
	await save(state);

	if (kept.length === 0) {
		state.phase = Phase.Done;
		await save(state);

		return state;
	}

	const byId = new Map(
		candidates.map((candidate) => [candidate.id, candidate]),
	);
	const context = await each(kept, async (item) => {
		const candidate = byId.get(item.id) as Candidate;
		const output = await ports.output(item.id).catch(() => null);

		return {
			candidate,
			triage: item,
			context: tail(output ?? candidate.excerpt, EXTENDED_CHARS),
		};
	});
	const answered = await ask(
		ports,
		state.strong,
		`Gaffer · unfinished-thread triage: proposals (${kept.length})`,
		proposalPrompt(context, projects),
		() => save(state),
	);

	if ("error" in answered) {
		return fail(`proposals: ${answered.error}`);
	}

	const proposals = parseProposals(
		answered.text,
		kept.map((item) => item.id),
	);

	if (!proposals.ok) {
		return fail(`proposals: ${proposals.error}`);
	}

	state.proposals = proposals.value.proposals;
	state.phase = Phase.Done;
	await save(state);

	return state;
};
