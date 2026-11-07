import { isDeepStrictEqual } from "node:util";
import { StageName } from "../flow/index.js";
import { type FlowSpec, hasStage } from "../spec/index.js";
import { checkOnEnters } from "./checks-enter.js";
import { hasOptions, registeredOptions, specOptions } from "./options.js";
import { InternalEffect } from "./types.js";

const INTERNAL: string[] = Object.values(InternalEffect);

const effectIssues = (registered: FlowSpec[], spec: FlowSpec): string[] => {
	const before = registeredOptions(registered);

	return Object.entries(specOptions(spec)).flatMap(([effectName, options]) => {
		if (INTERNAL.includes(effectName)) {
			return [`effects.${effectName}: the name is reserved for the engine`];
		}

		if (!Object.hasOwn(before, effectName)) {
			return hasOptions(options)
				? [
						`effects.${effectName}: a new effect may not have a limit, group or retries; they are fixed when the core starts`,
					]
				: [];
		}

		return isDeepStrictEqual(options, before[effectName])
			? []
			: [
					`effects.${effectName}: limit, group or retries differ from the registered effect`,
				];
	});
};

const stageIssues = (spec: FlowSpec): string[] => [
	...(hasStage(spec, StageName.Backlog)
		? []
		: [`stages: ${StageName.Backlog} stage is required`]),
	...(hasStage(spec, StageName.NeedsHuman)
		? []
		: [`stages: ${StageName.NeedsHuman} stage is required`]),
	...(spec.stages[StageName.NeedsHuman]?.onEnter === undefined
		? []
		: [`stages.${StageName.NeedsHuman}.onEnter: needs_human may not have one`]),
];

// Refusals for a parsed spec against the specs already registered (ADR 0021), one line each:
// reserved names, changed limit/group/retries, a new limited effect, an onEnter turning into `enter`
// where some onEnter has options, no backlog, no needs_human, an onEnter on needs_human.
export const applyIssues = (
	registered: FlowSpec[],
	spec: FlowSpec,
): string[] => [
	...effectIssues(registered, spec),
	...checkOnEnters(registered, spec),
	...stageIssues(spec),
];
