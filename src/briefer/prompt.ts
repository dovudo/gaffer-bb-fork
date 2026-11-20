import {
	actionsSection,
	commentsSection,
	contractSection,
	questionsSection,
	rulesSection,
	stopSection,
	workerSection,
} from "./prompt-facts.js";
import { WORK_RULES, WRITING_RULES } from "./prompt-rules.js";
import { BRIEF_TOOL, type BriefFacts } from "./types.js";

// The briefer's one prompt (ADR 0069): who it is for, the rules, then the facts.
export const buildBriefPrompt = (facts: BriefFacts): string =>
	[
		`You are Gaffer's briefer for task ${facts.key}. The task waits for its owner under "Needs you" (stage "${facts.stageTitle}", id ${facts.stage}). The owner did not work on this task and does not remember it; what the working agent left is written from inside the work and is hard to follow. Read the facts, check the real state on this machine read-only, and hand over one short decision card through the tool ${BRIEF_TOOL}.`,
		`You are in ${facts.directory}, the task's working directory${facts.branch ? ` (branch ${facts.branch})` : ""}.`,
		"",
		WORK_RULES,
		"",
		WRITING_RULES,
		"",
		"# Facts",
		"",
		`## Task ${facts.key}: ${facts.title}`,
		facts.description || "(no description)",
		"",
		...contractSection(facts),
		"",
		...stopSection(facts),
		"",
		...actionsSection(facts),
		"",
		...questionsSection(facts),
		"",
		...rulesSection(facts),
		"",
		...commentsSection(facts),
		"",
		...workerSection(facts),
	].join("\n");

export const NUDGE = `You have not handed over the brief. Call ${BRIEF_TOOL} now; if it refuses the brief, fix the listed problems and call it again.`;
