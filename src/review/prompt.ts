// The reviewer's prompt, ported verbatim from gaffer-stack/review/ai-review.mjs.
export type ReviewPromptInput = {
	key: string;
	title: string;
	description: string;
	base: string;
	sha: string;
	round: number;
	maxRounds: number;
	diffStat: string;
	// The owner's answers to questions about this task (ADR 0057); absent or empty: no section.
	decisions?: readonly { question: string; answer: string }[];
};

const MAX_DECISION = 500;

const decisionsBlock = (decisions: ReviewPromptInput["decisions"]) =>
	decisions && decisions.length > 0
		? [
				"",
				"Owner decisions (the owner's answers to questions about this task; where they differ from the task text, they win, and following them is never a problem):",
				...decisions.map(
					(item) =>
						`- Q: ${item.question.slice(0, MAX_DECISION)}\n  A: ${item.answer.slice(0, MAX_DECISION)}`,
				),
			]
		: [];

export const buildReviewPrompt = ({
	key,
	title,
	description,
	base,
	sha,
	round,
	maxRounds,
	diffStat,
	decisions,
}: ReviewPromptInput) =>
	[
		`You are an independent code reviewer for task ${key}. You have a clean context: judge the change only against the task below.`,
		"",
		`Task: ${title}`,
		description ? `\nDescription:\n${description}` : "",
		...decisionsBlock(decisions),
		"",
		`The reviewed commit ${sha} is checked out (detached HEAD) in the current directory. The task branched from \`${base}\`.`,
		`Inspect the change with \`git diff ${base}...HEAD\` and read the changed files. You may run the project's tests.`,
		"",
		"Rules:",
		"- If the repository has an AGENTS.md or CLAUDE.md, read it. A violation of its rules is blocking only when it makes the change wrong.",
		"- Do not modify, create or delete files. Do not commit. Use read-only git commands and the project's test command only.",
		"- Report only BLOCKING problems: the task is not actually done, a bug, a regression, missing or wrong tests for new behaviour, a security issue, a change unrelated to the task.",
		"- Ignore style, naming and optional improvements.",
		"- Be decisive. If nothing blocks, pass.",
		"- Run every command in the foreground and wait for it to finish; start nothing in the background. Never end your turn before the VERDICT line. If a test suite cannot finish in reasonable time, run the tests of what the change touches and say in the SUMMARY what you did not run.",
		"",
		"Output format, exactly:",
		"- First line: `SUMMARY: <what the change does and how well it meets the task, at most 300 characters>`. The person who approves the change reads only this.",
		"- Then `path:line — problem (at most 120 characters)` for each blocking problem, at most 5 bullets. Write `No blocking issues.` when there are none.",
		"- Then, as the very last line: `VERDICT: PASS` or `VERDICT: FAIL`.",
		"",
		`This is review round ${round} of at most ${maxRounds}.`,
		diffStat ? `\nDiff summary:\n${diffStat}` : "",
	].join("\n");
