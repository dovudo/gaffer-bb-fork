import type { Effect } from "gaffer";
import { overBudgetEffect, type Ports } from "../effects/index.js";
import type { BoardData } from "../flow/index.js";
import type { FlowSpec } from "../spec/index.js";
import { budgetResumeEffect } from "./budget.js";
import {
	blockEffect,
	displaceEffect,
	enterEffect,
	pinnedOf,
	repinEffect,
} from "./internal.js";
import { machineResumeEffect } from "./machine-resume.js";
import { registeredOptions } from "./options.js";
import { pinnedEffects } from "./pinned-effects.js";
import { keepPin, leaveMarks, missingEffect } from "./results.js";
import { InternalEffect, type PinnedSpecs } from "./types.js";
import { effectNames } from "./union.js";

const INTERNAL: string[] = Object.values(InternalEffect);

// One effect per registered name, running that name of the spec pinned in context.task; limit, group
// and retries come from the first spec that sets them. A returned data transform keeps flowVersionId.
// An unreadable or malformed pin throws its Pinned reason (`flow version <n> of project <id> is invalid:
// <issue>`), so the core records it as lastError. A pinned spec without the name returns a goto to
// needs_human with data.reason `effect <N> is not in flow version <n|built-in>`.
// Also holds the internal effects enter, displace and repin (InternalEffect), built here from internal.ts
// over the same per-version PinnedEffect cache, so registration needs nothing else from this module.
export const dispatchers = (
	ports: Ports,
	pinned: PinnedSpecs,
	specs: FlowSpec[],
): Record<string, Effect<BoardData>> => {
	const effectOf = pinnedEffects(ports, pinned);
	const options = registeredOptions(specs);
	const effects: Record<string, Effect<BoardData>> = {};

	for (const name of effectNames(specs)) {
		if (!INTERNAL.includes(name)) {
			effects[name] = {
				...options[name],
				run: async (context) => {
					const read = pinnedOf(pinned, context.task);
					const effect = effectOf(context.task, name);

					return effect
						? keepPin(leaveMarks(await effect.run(context), context.task.data))
						: missingEffect(name, read);
				},
			};
		}
	}

	const enter = enterEffect(pinned, effectOf);

	return {
		...effects,
		[InternalEffect.Enter]: {
			run: async (context) =>
				keepPin(leaveMarks(await enter.run(context), context.task.data)),
		},
		[InternalEffect.Displace]: displaceEffect(pinned),
		[InternalEffect.Repin]: repinEffect(),
		[InternalEffect.OverBudget]: overBudgetEffect(ports),
		[InternalEffect.BudgetResume]: budgetResumeEffect(pinned),
		[InternalEffect.Block]: blockEffect(),
		[InternalEffect.MachineResume]: machineResumeEffect(pinned),
	};
};
