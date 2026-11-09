import { BlockKind } from "../blocks/index.js";
import type { FlowSpec } from "../spec/index.js";
import { effectOf, stageOf } from "../versions/spec-read.js";

const WORK_BLOCKS: string[] = [BlockKind.Claim, BlockKind.Workdir];

// Whether an effect starts work: it moves the task to a stage that begins with a claim (git worktree) or a
// workdir (no git). `start`, `retry` and a custom start all qualify, whatever the flow calls them.
export const launches = (spec: FlowSpec, effect: string): boolean => {
	const entry = effectOf(spec, effect);

	if (
		!entry ||
		(entry.block !== BlockKind.Goto && entry.block !== BlockKind.Retry)
	) {
		return false;
	}

	const target = entry.params.stage;
	const onEnter =
		typeof target === "string" ? stageOf(spec, target)?.onEnter : undefined;
	const first = onEnter ? effectOf(spec, onEnter) : undefined;

	return first !== undefined && WORK_BLOCKS.includes(first.block);
};

// The action of `stageId` that starts work: `start` when it does, else the first one that does.
export const startActionOf = (
	spec: FlowSpec,
	stageId: string,
): string | undefined => {
	const actions = stageOf(spec, stageId)?.actions ?? [];

	return actions.includes("start") && launches(spec, "start")
		? "start"
		: actions.find((action) => launches(spec, action));
};
