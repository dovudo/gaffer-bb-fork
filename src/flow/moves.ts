import { EffectName as E, StageName } from "./types.js";

const wasClosed = (from: StageName) =>
	from === StageName.Done || from === StageName.Canceled;

const todoCandidate = (from: StageName) => {
	if (from === StageName.Backlog) {
		return E.Plan;
	}

	if (from === StageName.NeedsHuman) {
		return E.Retry;
	}

	return wasClosed(from) ? E.Reopen : E.Stop;
};

const restartCandidate = (from: StageName) => {
	if (from === StageName.Review) {
		return E.Rework;
	}

	return from === StageName.NeedsHuman ? E.Rebuild : E.Start;
};

const candidateOf = (from: StageName, to: StageName): E | null => {
	switch (to) {
		case StageName.Canceled:
			return E.Cancel;
		case StageName.Backlog:
			return E.Backlog;
		case StageName.Todo:
			return todoCandidate(from);
		case StageName.Verifying:
			if (from === StageName.Building) {
				return E.Built;
			}

			return restartCandidate(from);
		case StageName.Claiming:
		case StageName.Building:
			return restartCandidate(from);
		case StageName.Merging:
			return from === StageName.Review ? E.Approve : null;
		case StageName.Review:
			return null;
		case StageName.Done:
			return from === StageName.NeedsHuman ? E.MarkMerged : E.Approve;
		case StageName.NeedsHuman:
			return null;
	}
};

// Today's move table between kanban stages, unguarded: null only for the same stage or no candidate.
// Pure, so flow stays the bottom of engine → spec → blocks → effects → flow; moveEffect (engine) checks
// that the pinned `from` stage lists the candidate, which under KANBAN_SPEC is today's STAGES check (ADR 0023).
export const kanbanMove = (from: StageName, target: StageName): E | null =>
	from === target ? null : candidateOf(from, target);
