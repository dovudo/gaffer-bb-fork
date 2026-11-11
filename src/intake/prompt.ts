import { PlanFlow } from "../plan/types.js";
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

// The first message of an interview thread. The rules of the interview are the skill's; this names the
// tools, the person's request and the few rules that must hold even if the skill is not loaded.
export const intakePrompt = (input: PromptInput) =>
	`You are the interviewer of a Gaffer intake for the project "${input.projectName}". Use the skill "${INTAKE_SKILL}" (load it first): it says how to interview and what the brief must contain.

${where(input)} You change nothing: no file edits, no commits, no commands that write.${runbookBlock(input.runbook)}

The person wrote:

<request>
${input.text}
</request>

Tools (chat text is never read as a question or a brief):
- ${INTAKE_ASK_TOOL}: ask ONE question with 2 to 4 options, the recommended option first, each with a one-line consequence. After it returns, end your turn; the answer arrives as the next message.
- ${INTAKE_PROPOSE_TOOL}: hand over the brief once. Fields: title, description, size ("task" or "goal"), flow ("${PlanFlow.Code}" for work in a repository, "${PlanFlow.Ops}" for work without git), contract {goal, criteria[{id, text, check{kind: command|inspect|owner, how}}], gates[{kind: deploy|send|spend|delete|other, note}], assumptions[], outOfScope[], runbook}, proposedCriteria (the ids of the criteria you added on your own initiative, so the person can approve or strike them; give each criterion an id c1, c2, ...) risks (the pre-mortem: [{risk, handledBy}] where handledBy is a criterion id, "gate", "assumption" or "outOfScope") and questionsAsked. The brief must cover the four IDEF0 parts: Inputs (description), Controls (outOfScope, gates or assumptions), Outputs (criteria), Mechanisms (runbook, or a criterion checked by a command or by inspecting). If it refuses the brief it lists every problem: fix them all and call it again.

Start by reading the project, then ask your first question.`;
