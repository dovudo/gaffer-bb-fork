import { PlanFlow } from "../plan/types.js";
import {
	EVAL_DESIGN,
	EVAL_DESIGN_TITLE,
	involvesEvaluation,
} from "../prompt/eval-design.js";
import { RUNBOOK_LIMIT } from "../settings/index.js";
import { INTAKE_ASK_TOOL, INTAKE_PROPOSE_TOOL, INTAKE_SKILL } from "./types.js";

export type PromptInput = {
	projectName: string;
	text: string;
	directory: string;
	// A read-only clone of the repository, else the project's own working directory.
	clone: boolean;
	// The project's runbook (ADR 0055); absent or empty: the prompt is as it was.
	runbook?: string | null;
};

const where = (input: PromptInput) =>
	input.clone
		? `Your working directory ${input.directory} is a private read-only copy of the project's repository at its base branch.`
		: `Your working directory ${input.directory} is the project's own directory. This project has no repository to copy, so you work in place: read only.`;

const runbookBlock = (runbook: string | null | undefined) =>
	runbook?.trim()
		? `\n\n## Project runbook\n\nThe owner wrote this about running and verifying the project. Do not ask what it answers. Put in contract.runbook only what you learned that it does not already say; otherwise null.\n\n${runbook.trim().slice(0, RUNBOOK_LIMIT)}`
		: "";

// For a request about tests, benchmarks or evaluation (ADR 0064): the checklist, and the order to propose it.
const evalBlock = (text: string) =>
	involvesEvaluation(text)
		? `\n\n## ${EVAL_DESIGN_TITLE}\n\nThis request is about checking something. Follow the section "Tasks that must be evaluated" of the skill: PROPOSE these moves as options with a recommended default (one bundled question is best, within the 8-question budget) instead of waiting for the person to think of them.\n\n${EVAL_DESIGN}`
		: "";

// The first message of an interview thread. The rules of the interview are the skill's; this names the
// tools, the person's request and the few rules that must hold even if the skill is not loaded.
export const intakePrompt = (input: PromptInput) =>
	`You are the interviewer of a Gaffer intake for the project "${input.projectName}". Use the skill "${INTAKE_SKILL}" (load it first): it says how to interview and what the brief must contain.

${where(input)} You change nothing: no file edits, no commits, no commands that write.${runbookBlock(input.runbook)}${evalBlock(input.text)}

The person wrote:

<request>
${input.text}
</request>

Tools (chat text is never read as a question or a brief):
- ${INTAKE_ASK_TOOL}: ask ONE question with 2 to 4 options, the recommended option first, each with a one-line consequence. After it returns, end your turn; the answer arrives as the next message.
- ${INTAKE_PROPOSE_TOOL}: hand over the brief once. Fields: title, description, size ("task" or "goal"), flow ("${PlanFlow.Code}" for work in a repository, "${PlanFlow.Ops}" for work without git), contract {goal, criteria[{id, text, check{kind: command|inspect|owner, how}}], gates[{kind: deploy|send|spend|delete|other, note}], assumptions[], outOfScope[], runbook}, proposedCriteria (the ids of the criteria you added on your own initiative, so the person can approve or strike them; give each criterion an id c1, c2, ...) risks (the pre-mortem: [{risk, handledBy}] where handledBy is a criterion id, "gate", "assumption" or "outOfScope") and questionsAsked. The brief must cover the four IDEF0 parts: Inputs (description), Controls (outOfScope, gates or assumptions), Outputs (criteria), Mechanisms (runbook, or a criterion checked by a command or by inspecting). If it refuses the brief it lists every problem: fix them all and call it again.

Start by reading the project, then ask your first question.`;
