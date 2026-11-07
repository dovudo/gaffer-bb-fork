import { StageName } from "../flow/index.js";
import { type CoreTask, stageOf } from "./engine-tasks.js";
import { type LedgerSummary, Phase } from "./schema-row.js";

const PHASES: Partial<Record<StageName, Phase>> = {
	[StageName.Claiming]: Phase.Claim,
	[StageName.Building]: Phase.Impl,
	[StageName.Verifying]: Phase.Verify,
	[StageName.Review]: Phase.Review,
	[StageName.Merging]: Phase.Merge,
	[StageName.NeedsHuman]: Phase.Impl,
};

// The card's ledger line: present while the task is in a stage the engine works on.
export const ledgerOf = (core: CoreTask | undefined): LedgerSummary | null => {
	const stage = stageOf(core);
	const phase = stage ? PHASES[stage] : undefined;

	if (!core || !phase) {
		return null;
	}

	return {
		phase,
		attempt: core.data.attempts ?? 0,
		rejections: 0,
		branch: core.data.branch ?? null,
		runId: null,
		originThreadId: core.data.threadId ?? null,
	};
};
