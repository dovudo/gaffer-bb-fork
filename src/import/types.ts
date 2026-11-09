// "Triage unfinished threads": bb threads that stopped half way become Gaffer tasks (fork, see ADR 0041).

// A bb thread as the scan reads it (bb.sdk.threads.list).
export type ThreadRow = {
	id: string;
	projectId: string;
	title: string | null;
	titleFallback?: string | null;
	status: string;
	parentThreadId: string | null;
	originPluginId?: string | null;
	visibility?: string | null;
	archivedAt: number | null;
	deletedAt?: number | null;
	updatedAt: number;
};

// A thread's kanban card (kanban plugin, read only).
export type Card = { column: string; note: string | null };

export type Candidate = {
	id: string;
	title: string;
	status: string;
	bbProjectId: string;
	bbProjectName: string;
	column: string | null;
	note: string | null;
	updatedAt: number;
	// The last characters of the thread's final output.
	excerpt: string;
	// `@thread:<id>`, which bb renders as a link.
	link: string;
};

export type Running = { id: string; title: string; bbProjectName: string };

// Why a thread is not a candidate, counted for the person.
export type Skipped = {
	child: number;
	archived: number;
	gaffer: number;
	attached: number;
	old: number;
	hidden: number;
};

export type Scan = {
	days: number;
	scannedAt: number;
	candidates: Candidate[];
	running: Running[];
	skipped: Skipped;
};

export enum Unfinished {
	Yes = "да",
	No = "нет",
	Unclear = "неясно",
}

export enum WorkType {
	Code = "код",
	Ops = "операции",
	Research = "исследование",
}

export enum Decision {
	Continue = "продолжить",
	Keep = "оставить как есть",
	Close = "закрыть",
}

export enum FlowKind {
	Code = "код",
	Ops = "операции без git",
}

// A provider and model, in order of preference.
export type ModelChoice = { provider: string; model: string };

export type ImportModels = { cheap: ModelChoice[]; strong: ModelChoice[] };

export const DEFAULT_MODELS: ImportModels = {
	cheap: [
		{ provider: "claude-code", model: "claude-haiku-5-5" },
		{ provider: "codex", model: "gpt-6.1-terra" },
		{ provider: "codex", model: "gpt-5.6-luna" },
	],
	strong: [
		{ provider: "claude-code", model: "claude-opus-5-5" },
		{ provider: "codex", model: "gpt-6.1-sol" },
	],
};

export const DEFAULT_DAYS = 14;
