import type { Task } from "gaffer";
import type { BoardData, EngineAction, Review } from "../flow/index.js";
import type { PinnedSpec } from "../versions/index.js";

export type CallResult = { ok: true } | { ok: false; reason: string };

export type EngineState = {
	taskId: string;
	coreTaskId: string | null;
	stage: string | null;
	effectName: string | null;
	effectState: string | null;
	lastError: { message: string; effectName: string } | null;
	counter: number;
	actions: EngineAction[];
	reason: string | null;
	branch: string | null;
	worktreePath: string | null;
	attempts: number;
	mergedSha: string | null;
	review: Review | null;
};

// The snapshot and pinned spec a gated call is checked and fenced against.
export type Gate =
	| { ok: true; task: Task<BoardData>; pinned: PinnedSpec }
	| { ok: false; reason: string };

// The latest stored version number an apply expects (null: none), checked inside the project lock (ADR 0029).
export type ExpectedLatest = { latest: number | null };
