import {
	evalDesignSection,
	involvesEvaluation,
} from "../prompt/eval-design.js";
import { EVAL_PLAN_RULES } from "./eval-rules.js";
import { PROPOSE_TOOL } from "./propose.js";
import type { Plan, PlanRecord } from "./types.js";

export type PlannerPromptInput = {
	key: string;
	projectName: string;
	record: PlanRecord;
	maxTasks: number;
	directory: string;
};

const RULES = [
	"Split the goal into vertical slices: each task delivers something that works end to end (a user-visible or caller-visible behaviour), not a horizontal layer such as 'all models' or 'all tests'.",
	"Every task must be verifiable: its acceptance criteria name a test, a command or a scenario that proves it is done. A task you cannot verify is too vague; sharpen it or drop it.",
	"Keep dependencies minimal: add `dependsOn` only when a task cannot be built or checked without the other one being merged. Independent tasks must not be chained 'for order'; parallel work is the point.",
	"No speculative tasks ('just in case', 'cleanup later', 'refactor X' that the goal does not need). If the goal does not need it, leave it out.",
	"Each task is sized for one agent in one session: a reviewable change, not a project. Split anything larger.",
	'Name the areas each task will change in `touches`: a few path prefixes or globs (`src/plan/`, `scripts/eval-*.ts`, `test/fixtures/replay/**`), or the string "unknown" when you cannot tell. Two tasks whose areas overlap must not run in parallel: they would stop on merge conflicts with each other. Add a dependency between them (the later one depends on the earlier) and say in the summary which tasks you chained for this reason.',
	'Use `flow: "код"` for tasks that change a repository; `flow: "операции без git"` for tasks that only run commands or produce a report and change no repository.',
	"Write titles, descriptions and criteria in English, unless the goal is written in another language.",
];

const planText = (plan: Plan) => JSON.stringify(plan, null, 2);

// The evaluation rules and the checklist, only for a goal that is about checking something (ADR 0064).
const evalParts = (record: PlanRecord): string[] => {
	const text = `${record.goal}\n${record.notes}`;

	return involvesEvaluation(text)
		? [
				section(
					"Evaluation work",
					EVAL_PLAN_RULES.map((rule) => `- ${rule}`).join("\n"),
				),
				evalDesignSection(text),
			]
		: [];
};

const section = (title: string, body: string) => `## ${title}\n\n${body}`;

// The planner's seed prompt. It reads the repository but changes nothing; it hands the plan back through the tool.
export const plannerPrompt = (input: PlannerPromptInput): string => {
	const { record } = input;
	const parts = [
		`# Plan the goal ${input.key} for project ${input.projectName}`,
		section("Goal", record.goal.trim()),
		section(
			"Architecture notes",
			record.notes.trim() || "None given: read the repository.",
		),
		section(
			"Your job",
			`Read the repository in ${input.directory} (read only: do not edit, create or delete files, do not run installs or builds that write into it, do not commit) and decompose the goal into a small set of tasks with dependencies. Before planning, look for earlier work on the goal (open PRs, branches, tickets, notes) and say in the summary whether the plan continues it or replaces it. You hand the plan over ONLY by calling the tool \`${PROPOSE_TOOL}\`; text you write in the chat is not read. A person reviews the plan before anything is built.`,
		),
		section("Rules", RULES.map((rule) => `- ${rule}`).join("\n")),
		...evalParts(record),
		section(
			"The plan",
			[
				`Call \`${PROPOSE_TOOL}\` with \`summary\` and \`tasks\`, at most ${input.maxTasks} tasks.`,
				'Each task: `ref` (short unique id such as `parser`, lowercase), `title`, `description` (what to build and where, enough for an agent that has not seen this chat), `acceptance` (list of checkable criteria, at least one), `dependsOn` (list of refs, may be empty), `flow`, `touches` (list of path prefixes or globs, or "unknown").',
				"The tool checks the plan. If it answers with problems (unknown ref, cycle, too many tasks, empty criteria, overlapping areas without a dependency), fix them and call it again. When it accepts the plan, stop.",
			].join("\n"),
		),
	];

	if (record.feedback && record.previous) {
		parts.push(
			section(
				`Round ${record.round}: the person sent the previous plan back`,
				`Their comment:\n\n${record.feedback}\n\nThe previous plan:\n\n${planText(record.previous)}\n\nProduce a corrected plan that addresses the comment; keep what was fine.`,
			),
		);
	}

	return `${parts.join("\n\n")}\n`;
};
