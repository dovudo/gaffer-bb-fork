import type { PluginAgentConfiguration } from "@get-bb/plugin-sdk";
import { autonomyConfiguration } from "../autonomy/index.js";
import { REVIEW_ROLE, REVIEW_TOOL } from "../backlog-review/index.js";
import { BRIEF_TOOL, BRIEFER_ROLE } from "../briefer/index.js";
import { EVALUATOR_PRESET, VERDICT_TOOL } from "../evaluator/index.js";
import {
	INTAKE_ASK_TOOL,
	INTAKE_PROPOSE_TOOL,
	INTAKE_ROLE,
	INTAKE_SKILL,
} from "../intake/index.js";
import { PLANNER_PRESET, PROPOSE_TOOL } from "../plan/index.js";

// The metadata key Gaffer seeds on a planner thread at spawn.
export const ROLE_KEY = "gafferRole";
// Every thread Gaffer does not configure otherwise keeps the plugin's own skill.
export const SKILLS = ["gaffer-bb"];

// bb allows one agent configuration per plugin, so every per-thread rule lives in this one function:
// the planner gets its plan tool and nothing else, the evaluator (ADR 0052) its verdict tool, the briefer
// (ADR 0069) its brief tool; an interviewer
// (ADR 0051) its two tools and its own skill; a builder of a strict project gets the autonomy rules
// (ADR 0045) and the skill; every other thread (reviewer, investigator, reference, a person's own) the skill.
export const agentConfiguration = (metadata: {
	readonly [key: string]: unknown;
}): PluginAgentConfiguration => {
	if (metadata[ROLE_KEY] === PLANNER_PRESET) {
		return { tools: [PROPOSE_TOOL], skills: [] };
	}

	// The evaluator gets its verdict tool and nothing else, not even the skill.
	if (metadata[ROLE_KEY] === EVALUATOR_PRESET) {
		return { tools: [VERDICT_TOOL], skills: [] };
	}

	// The briefer (ADR 0069) gets its brief tool and nothing else.
	if (metadata[ROLE_KEY] === BRIEFER_ROLE) {
		return { tools: [BRIEF_TOOL], skills: [] };
	}

	// The backlog review (ADR 0079) gets its report tool and nothing else.
	if (metadata[ROLE_KEY] === REVIEW_ROLE) {
		return { tools: [REVIEW_TOOL], skills: [] };
	}

	if (metadata[ROLE_KEY] === INTAKE_ROLE) {
		return {
			tools: [INTAKE_ASK_TOOL, INTAKE_PROPOSE_TOOL],
			skills: [INTAKE_SKILL],
		};
	}

	return { ...autonomyConfiguration(metadata), skills: SKILLS };
};
