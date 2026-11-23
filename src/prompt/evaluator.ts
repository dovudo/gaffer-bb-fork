import {
	type Contract,
	type Criterion,
	CriterionStatus,
	hasWants,
	isWant,
	WANT_MARK,
} from "../contract/index.js";
import { RUNBOOK_LIMIT } from "../settings/schema.js";
import { PROGRESS_FILE } from "./autonomy.js";
import { trizReference, trizTemplate } from "./triz.js";

export type EvaluatorInput = {
	key: string;
	contract: Contract;
	// The builder's PROGRESS.md as read, or null when the file is missing.
	progress: string | null;
	round: number;
	maxRounds: number;
	// Git tasks: the files changed since the base and the checkout the evaluator may read and run in.
	files: string[] | null;
	directory: string;
	// The builder's last round was cut by the round token limit.
	cut: boolean;
	// The evaluator's own tool, named here so the prompt and the tool cannot drift apart.
	tool: string;
	// The time now as an ISO string: a wait is set relative to it.
	now: string;
	// The project's runbook (ADR 0055): shown when the contract has none of its own.
	projectRunbook?: string | null;
	// The loop's counters (ADR 0062): rounds in a row that moved nothing, and major drifts in a row. Absent or 0
	// (and not the last round): no analysis paragraph, the prompt is as before.
	stalled?: number;
	majorDrift?: number;
	// The last round already moved nothing, so the builder was told to take a different approach (TRIZ): the
	// reference list is shown. Absent or false: no list, the prompt is as before.
	differentApproach?: boolean;
	// The task text's own «Проверка» section (ADR 0084); absent or null: the steps come from the criteria alone.
	checkSection?: string | null;
	// Questions to the owner so far (ADR 0057), answered or not; absent or empty: no section, the prompt is as before.
	questions?: readonly {
		id: number;
		question: string;
		blocking: boolean;
		answer: string | null;
	}[];
};

const questionLine = (item: NonNullable<EvaluatorInput["questions"]>[number]) =>
	`#${item.id} (${item.blocking ? "blocking" : "does not block"}) ${item.question.slice(0, MAX_EVIDENCE)} - ${item.answer === null ? "NOT ANSWERED YET" : `owner's answer: ${item.answer.slice(0, MAX_EVIDENCE)}`}`;

const MAX_PROGRESS = 12_000;
const MAX_FILES = 200;
const MAX_EVIDENCE = 500;

const list = (lines: readonly string[]) =>
	lines.length === 0 ? "none" : lines.map((line) => `- ${line}`).join("\n");

const criterionLine = (item: Criterion) => {
	const earlier =
		item.status === CriterionStatus.Pending || !item.evidence
			? ""
			: ` Earlier evidence: ${item.evidence.slice(0, MAX_EVIDENCE)}`;

	return `${item.id} [previous status: ${item.status}] ${item.text}${isWant(item) ? WANT_MARK : ""} (check: ${item.check.kind}: ${item.check.how})${earlier}`;
};

// The contract's own runbook wins; without one the project's, cut at the setting's limit.
const runbookOf = ({ contract, projectRunbook }: EvaluatorInput) =>
	contract.runbook ??
	(projectRunbook?.trim().slice(0, RUNBOOK_LIMIT) || "none");

const changes = (input: EvaluatorInput) =>
	input.files === null
		? "This task has no git repository. Compare the actions listed in PROGRESS.md and DECISIONS.md and the state of the system with the goal."
		: `Files changed since the base (${input.files.length}):\n${list(input.files.slice(0, MAX_FILES))}${input.files.length > MAX_FILES ? `\n(${input.files.length - MAX_FILES} more not listed)` : ""}\nYou work in a read-only copy of the repository at ${input.directory}; the builder's own working copy is elsewhere.`;

const WANT_RULE =
	"Criteria marked (want) are judged and reported like the others, but they never block `done`: `done` needs every criterion without that mark passed. They do not count when you decide whether a round moved a criterion.";

const stopRisk = (input: EvaluatorInput) =>
	(input.stalled ?? 0) >= 1 ||
	(input.majorDrift ?? 0) >= 1 ||
	input.round >= input.maxRounds;

// The owner reads an `owner` verdict on a decision card (ADR 0068).
export const OWNER_BRIEF_RULE =
	"With `owner`, write `question` in Russian for the owner and help them decide with one click: `context` (what happened, at most two sentences), 2 or 3 `options` (a short label and what happens if it is chosen; take them from the builder's `Needs owner` when it lists some), `recommended` (the number of the option you would choose) and `why`.";

const ANALYSIS_RULE =
	"This task may be stopped for a person by your report (the next round that moves no criterion, a second major drift in a row, or the last round). When your report would do that, set `analysis`: an IS / IS NOT table for What (what fails / what works), Where (which criteria, files or system parts / which not), When (since which round / before that) and Extent (how many criteria, how much), then the most likely cause and the cheapest test to confirm it. The tool refuses such a report without it.";

const pivotBlock = () =>
	`The last round moved no criterion, so the builder was told to take a different approach. Judge whether it applied the principle named after "Try:". If this round moved nothing again, the task stops for a person: give \`analysis\`. A \`next\` that must demand a different approach follows this template: "${trizTemplate}"\n${trizReference()}`;

// What a `done` report gives the owner's Review card (ADR 0084).
const howToCheckRule = (input: EvaluatorInput) =>
	[
		"When the verdict is `done`, also give `howToCheck`: 2 to 6 steps, in Russian, for a person who did not read the code to check the result by hand. Each step says where to go (a URL, a screen or a command; the test account or demo data when the contract, the runbook or the task names them) and what to do, and `expected` says what they must see. Build the steps from the criteria, those only the owner can confirm and the inspections first. No file paths unless the step is a command.",
		...(input.checkSection
			? [
					`The task's own check section, to build the steps from:\n${input.checkSection}`,
				]
			: []),
		"Give `unchecked`: what you could not check on the real system (an empty list when you checked everything there), and `risks`: up to 3 changed files where a mistake would hurt most, each with why.",
	].join("\n");

// The evaluator's start prompt (ADR 0052). The numbered rules are the plan's text; the lines around them only
// give the facts. Do not weaken a rule here: an evaluator that agrees too easily defeats the loop.
export const evaluatorPrompt = (input: EvaluatorInput): string => {
	const { contract } = input;

	return [
		`You are the evaluator of task ${input.key}. You did not write this work and you do not trust the report of the agent that did.`,
		`Round ${input.round} of at most ${input.maxRounds}. The time now is ${input.now}; a wait must end after it and at most 24 hours later.`,
		`Goal (fixed): ${contract.goal}`,
		`Out of scope (fixed): ${contract.outOfScope.join("; ") || "nothing is listed"}`,
		`Gates (never performed by the pipeline): ${contract.gates.map((item) => `${item.kind}: ${item.note}`).join("; ") || "none"}`,
		`Criteria:\n${list(contract.criteria.map(criterionLine))}`,
		`Project runbook: ${runbookOf(input)}`,
		...(input.questions && input.questions.length > 0
			? [
					`Questions already put to the owner (the builder's and yours):\n${list(input.questions.map(questionLine))}\nAn owner's answer is a decision: where it differs from the goal, a criterion or the task text, the answer wins and following it is never drift. Do not ask the same thing again. \`done\` is refused while a blocking question, or a question about a criterion that is not passed, is unanswered.`,
				]
			: []),
		`Builder's ${PROGRESS_FILE}:\n${input.progress === null ? "(the file does not exist: the builder did not report)" : input.progress.slice(-MAX_PROGRESS)}`,
		changes(input),
		...(input.cut
			? [
					"The builder's last round was stopped because it reached the round token limit. Judge what was achieved.",
				]
			: []),
		[
			"Do this, in order:",
			'1. For every criterion, perform its check yourself on the real system: run the command, read the log, open the page. A claim in PROGRESS.md, a green test of a double, or "it should work" is not evidence. Put the evidence (command output, path and line, the record you saw) into `evidence`.',
			"2. Mark `passed` only with evidence. Doubt means `failed`. A check you cannot perform is `pending` with the reason, never `passed`.",
			"3. Look for drift: everything that changed and is not needed by a criterion, anything touching the out-of-scope list or a gate. Name each item. Set `drift`.",
			"4. Decide the verdict: `done` only if every criterion is passed and drift is none or minor-and-reverted; `continue` with `next` naming the criteria ids still to do and exactly what to change; `wait` when a criterion can only be checked later (give waitUntil within 24 hours and waitFor); `owner` when only the person can proceed (one concrete action, say whether it blocks).",
			"5. If the last two rounds did not move any criterion, require a different approach in `next`.",
		].join("\n"),
		`With \`owner\`, \`blocking\` says whether it blocks: true (the default) when nothing can go on without the answer, the task stops for the person; false when the other criteria can proceed, then the question joins the owner's queue, the loop goes on, and you also give \`next\` naming the criteria still to do.`,
		OWNER_BRIEF_RULE,
		howToCheckRule(input),
		`When the verdict is \`done\`, set \`gate\` to true if a gated action is still to be done by a person or the builder left anything under \`Needs owner\` in ${PROGRESS_FILE}: such a task never finishes without a person. If a gated action was performed by the pipeline, that is major drift.`,
		`Compare what changed (the diff for repositories; the actions listed in ${PROGRESS_FILE} and DECISIONS.md and the system state for tasks without git) with the goal, the criteria and the out-of-scope list. Anything not needed by a criterion is drift. Name each drifting file or action.`,
		`${PROGRESS_FILE}, DECISIONS.md and a .claude directory are the pipeline's own bookkeeping: they are never drift and the builder must keep them. Judge the work, not the bookkeeping.`,
		`If a criterion can never be satisfied in this environment because the criterion itself is wrong (for example it demands a git repository, a commit or a branch but the task works in a plain directory), do not keep sending the builder back: answer \`owner\` and put in \`question\` the corrected wording of that criterion, so the person can approve the fix.`,
		`When the report says a round moved no criterion and you send the builder back, \`next\` must start with "Different approach required: the previous approach did not move <id>. Try: ..." and name another way. If drift is minor or major the verdict is \`continue\`: the builder reverts first.`,
		...(hasWants(contract) ? [WANT_RULE] : []),
		...(stopRisk(input) ? [ANALYSIS_RULE] : []),
		...(input.differentApproach ? [pivotBlock()] : []),
		`Run every command in the foreground and wait for it to finish; start nothing in the background. Never end your turn before you have called the ${input.tool} tool. If a test suite cannot finish in reasonable time, run the tests of what the change touches and say in the evidence what you did not run.`,
		`Do not fix anything yourself, do not change files or the system, do not perform gated actions, do not run anything that sends, spends or deletes. Report only through the ${input.tool} tool; if it refuses the report, fix the listed problems and call it again.`,
	].join("\n\n");
};
