import type {
	Candidate,
	Card,
	Running,
	Scan,
	Skipped,
	ThreadRow,
} from "./types.js";

export const EXCERPT_CHARS = 1500;

const DAY_MS = 86_400_000;
const GAFFER_PLUGIN = "gaffer-bb";

type Select = {
	now: number;
	days: number;
	// Threads already attached to a Gaffer task.
	attached: ReadonlySet<string>;
};

export type Selected = {
	// Roots worth a look, newest first; their excerpts and cards are read afterwards.
	picked: ThreadRow[];
	running: ThreadRow[];
	skipped: Skipped;
};

// The model-free part of the scan: root threads that are not running, not archived, not Gaffer's own and not
// attached to a task, updated in the last `days`. Running roots are listed apart and never analysed.
export const selectThreads = (
	threads: readonly ThreadRow[],
	{ now, days, attached }: Select,
): Selected => {
	const skipped: Skipped = {
		child: 0,
		archived: 0,
		gaffer: 0,
		attached: 0,
		old: 0,
		hidden: 0,
	};
	const picked: ThreadRow[] = [];
	const running: ThreadRow[] = [];
	const since = now - days * DAY_MS;

	for (const thread of threads) {
		if (thread.parentThreadId) {
			skipped.child += 1;
		} else if (thread.archivedAt !== null || thread.deletedAt) {
			skipped.archived += 1;
		} else if (thread.visibility && thread.visibility !== "visible") {
			skipped.hidden += 1;
		} else if (thread.originPluginId === GAFFER_PLUGIN) {
			skipped.gaffer += 1;
		} else if (attached.has(thread.id)) {
			skipped.attached += 1;
		} else if (thread.status === "active") {
			running.push(thread);
		} else if (thread.updatedAt < since) {
			skipped.old += 1;
		} else {
			picked.push(thread);
		}
	}

	picked.sort((left, right) => right.updatedAt - left.updatedAt);

	return { picked, running, skipped };
};

export const titleOf = (thread: ThreadRow) =>
	(thread.title ?? thread.titleFallback ?? "").trim() || thread.id;

export const tail = (text: string | null, chars: number) => {
	const clean = (text ?? "").trim();

	return clean.length <= chars ? clean : `…${clean.slice(-chars)}`;
};

export const candidateOf = (
	thread: ThreadRow,
	extra: {
		projectName: string;
		card: Card | null;
		output: string | null;
	},
): Candidate => ({
	id: thread.id,
	title: titleOf(thread),
	status: thread.status,
	bbProjectId: thread.projectId,
	bbProjectName: extra.projectName,
	column: extra.card?.column ?? null,
	note: extra.card?.note ?? null,
	updatedAt: thread.updatedAt,
	excerpt: tail(extra.output, EXCERPT_CHARS),
	link: `@thread:${thread.id}`,
});

export const runningOf = (thread: ThreadRow, projectName: string): Running => ({
	id: thread.id,
	title: titleOf(thread),
	bbProjectName: projectName,
});

export const scanOf = (
	days: number,
	now: number,
	candidates: Candidate[],
	running: Running[],
	skipped: Skipped,
): Scan => ({ days, scannedAt: now, candidates, running, skipped });
