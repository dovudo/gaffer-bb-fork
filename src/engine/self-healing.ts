import type { Task } from "gaffer";
import { type BoardData, FLOW_NAME, StageName } from "../flow/index.js";
import { outageRetry } from "../ui/needs-you-ask.js";
import { conflictOf } from "./conflict.js";
import { activeWait } from "./machine-check.js";
import { legacyLinkStop } from "./machine-legacy.js";
import { MAX_OUTAGE_RETRIES, type OutageState } from "./outage.js";
import type { Engine } from "./types.js";

// A stop Gaffer handles by itself on a coming pass: an outage with retries left, or a merge conflict the builder
// is still sent to resolve (ADR 0066). Such a stop is not announced, so there is no toast, chime or push for it;
// once Gaffer gives up, the task is announced like any other stop (ADR 0045).
export const selfHealing = (
	engine: Engine,
	outages: OutageState,
	taskId: string,
	core: Task<BoardData>,
): boolean => {
	if (
		core.flowName !== FLOW_NAME ||
		core.stageName !== StageName.NeedsHuman ||
		core.effectName
	) {
		return false;
	}

	// A lost link Gaffer waits out by itself (ADR 0087), an older park of one included.
	if (
		conflictOf(engine, core) !== null ||
		activeWait(core) !== null ||
		legacyLinkStop(core.data.reason ?? "")
	) {
		return true;
	}

	const pinned = engine.versions.pinned.ofTask(core);
	const actions = pinned.ok
		? (pinned.spec.stages[core.stageName]?.actions ?? [])
		: [];
	const retry = outageRetry(core.data.reason ?? "", actions);

	return (
		retry !== null &&
		actions.includes(retry.effect) &&
		(outages.retries.get(taskId) ?? 0) < MAX_OUTAGE_RETRIES
	);
};
