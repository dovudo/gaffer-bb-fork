import { involvesEvaluation } from "./eval-detect.js";
import { EVAL_MOVES } from "./eval-moves.js";

export { EVAL_MOVES } from "./eval-moves.js";
export { involvesEvaluation };

export const EVAL_DESIGN_TITLE =
	"How to design the checking of anything that has to be evaluated";

const INTRO =
	"Apply this when the task involves tests, benchmarks, evaluation, regression gates, ML or LLM behaviour, classification, extraction, data quality, or any acceptance that needs examples to judge it. Skip it for plain code or ops tasks. Do not wait for the owner to dictate the cases: design the check yourself, propose it, and let the owner adjust.";

const OUTRO =
	"Turn each move that applies into a task, a criterion, a gate, an assumption or an out-of-scope line. A move nobody wrote down is a move that will be skipped.";

// The checklist as prompt text; the same ten moves are summarised in the intake skill.
export const EVAL_DESIGN = [
	INTRO,
	EVAL_MOVES.map(
		(move, index) =>
			`${index + 1}. ${move.name} (applies when ${move.when}). ${move.do}`,
	).join("\n"),
	OUTRO,
].join("\n\n");

// The block as a prompt section, or "" when the text is not about evaluation, so other prompts stay as they were.
export const evalDesignSection = (text: string) =>
	involvesEvaluation(text) ? `## ${EVAL_DESIGN_TITLE}\n\n${EVAL_DESIGN}` : "";
