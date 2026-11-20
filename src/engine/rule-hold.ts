import type { Task } from "gaffer";
import type { BoardData } from "../flow/index.js";
import {
	BriefState,
	ruleOutcomeOf,
	ruleUndecided,
	type Task as StoreTask,
} from "../store/index.js";
import type { Engine } from "./types.js";

// The brief of a stop arrives up to 5 min after it (src/briefer BRIEF_TIMEOUT_MS); a stop is held at most this long.
export const RULE_HOLD_MS = 7 * 60_000;

// Per core task: the counter of the stop held and since when.
export type RuleHolds = Map<string, { counter: number; since: number }>;

// A stop an owner rule may still decide (ADR 0077) is not announced yet: no toast, chime or push. That is while the
// project has an enabled rule and the stop's brief is not written yet, or names a rule Gaffer has not decided on;
// at most RULE_HOLD_MS, so a brief that never comes (a Hermes card, the briefer down) never hides a stop. A stop
// the brief left to the owner (no rule, a hard-list option, the loop guard, a failed run) is announced then.
export const ruleHolds = (
	engine: Engine,
	task: StoreTask,
	core: Task<BoardData>,
	attention: boolean,
	holds: RuleHolds,
	now: number,
): boolean => {
	const { store } = engine;

	if (
		!attention ||
		core.effectName ||
		store.hermesByTask(task.id) ||
		store.rulesFor(task.projectId).length === 0
	) {
		holds.delete(core.id);

		return false;
	}

	const row = store.getBrief(task.id);
	const brief = row?.counter === core.counter ? row : undefined;
	const open =
		brief === undefined ||
		brief.state === BriefState.Queued ||
		brief.state === BriefState.Running ||
		(brief.state === BriefState.Ready &&
			ruleUndecided(ruleOutcomeOf(brief.ruleOutcome)));
	const held = holds.get(core.id);
	const since = held?.counter === core.counter ? held.since : now;

	holds.set(core.id, { counter: core.counter, since });

	return open && now - since < RULE_HOLD_MS;
};
