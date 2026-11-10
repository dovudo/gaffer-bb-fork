import {
	type Contract,
	type Criterion,
	CriterionStatus,
} from "../contract/index.js";
import { RUNBOOK_LIMIT } from "../settings/schema.js";
import { PROGRESS_FILE } from "./autonomy.js";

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

	return `${item.id} [previous status: ${item.status}] ${item.text} (check: ${item.check.kind}: ${item.check.how})${earlier}`;
};

// The contract's own runbook wins; without one the project's, cut at the setting's limit.
const runbookOf = ({ contract, projectRunbook }: EvaluatorInput) =>
	contract.runbook ??
	(projectRunbook?.trim().slice(0, RUNBOOK_LIMIT) || "none");

const changes = (input: EvaluatorInput) =>
	input.files === null
		? "This task has no git repository. Compare the actions listed in PROGRESS.md and DECISIONS.md and the state of the system with the goal."
		: `Files changed since the base (${input.files.length}):\n${list(input.files.slice(0, MAX_FILES))}${input.files.length > MAX_FILES ? `\n(${input.files.length - MAX_FILES} more not listed)` : ""}\nYou work in a read-only copy of the repository at ${input.directory}; the builder's own working copy is elsewhere.`;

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
					`Questions already put to the owner (the builder's and yours):\n${list(input.questions.map(questionLine))}\nDo not ask the same thing again. \`done\` is refused while a blocking question, or a question about a criterion that is not passed, is unanswered.`,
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
		`When the verdict is \`done\`, set \`gate\` to true if a gated action is still to be done by a person or the builder left anything under \`Needs owner\` in ${PROGRESS_FILE}: such a task never finishes without a person. If a gated action was performed by the pipeline, that is major drift.`,
		`Compare what changed (the diff for repositories; the actions listed in ${PROGRESS_FILE} and DECISIONS.md and the system state for tasks without git) with the goal, the criteria and the out-of-scope list. Anything not needed by a criterion is drift. Name each drifting file or action.`,
		`${PROGRESS_FILE}, DECISIONS.md and a .claude directory are the pipeline's own bookkeeping: they are never drift and the builder must keep them. Judge the work, not the bookkeeping.`,
		`If a criterion can never be satisfied in this environment because the criterion itself is wrong (for example it demands a git repository, a commit or a branch but the task works in a plain directory), do not keep sending the builder back: answer \`owner\` and put in \`question\` the corrected wording of that criterion, so the person can approve the fix.`,
		`When the report says a round moved no criterion and you send the builder back, \`next\` must start with "Different approach required: the previous approach did not move <id>. Try: ..." and name another way. If drift is minor or major the verdict is \`continue\`: the builder reverts first.`,
		`Do not fix anything yourself, do not change files or the system, do not perform gated actions, do not run anything that sends, spends or deletes. Report only through the ${input.tool} tool; if it refuses the report, fix the listed problems and call it again.`,
	].join("\n\n");
};
