// «Что сделано» on the Focus decision card (ADR 0091): at most five points, each from data Gaffer already keeps —
// the decision packet's lines (ADR 0084) or the agent's newest result, what the briefer checked (ADR 0069), the
// checks, the criteria, the commits and the pull request. Nothing is asked of a model for it.
import { clipLine } from "./decision-happened.js";

export const MAX_FACTS = 5;

export type FactsInput = {
	// The decision packet's «Что сделано» lines; empty outside Review.
	done: readonly string[];
	// The agent's newest result (happenedOf), used when the packet has none.
	happened: readonly string[];
	// What the briefer checked on the machine; empty when nothing.
	verified: string;
	checks: readonly { name: string; ok: boolean }[];
	criteria: { passed: number; total: number } | null;
	commits: readonly string[];
	pr: { number: number; state: string | null } | null;
};

const checksLine = (checks: FactsInput["checks"]) => {
	const failed = checks.filter((item) => !item.ok).map((item) => item.name);
	const passed = checks.length - failed.length;
	const head = `Проверки: ${passed} из ${checks.length} прошли`;

	return failed.length === 0 ? head : `${head}; упали: ${failed.join(", ")}`;
};

const prLine = (pr: NonNullable<FactsInput["pr"]>) =>
	`PR #${pr.number}${pr.state ? ` (${pr.state.toLowerCase()})` : ""}`;

export const doneFacts = (input: FactsInput): string[] => {
	const story = input.done.length > 0 ? input.done : input.happened;
	const facts = [
		...story.slice(0, 2),
		input.verified.trim() === "" ? null : `Проверено: ${input.verified}`,
		input.checks.length > 0 ? checksLine(input.checks) : null,
		input.criteria && input.criteria.total > 0
			? `Критерии: ${input.criteria.passed} из ${input.criteria.total} выполнены`
			: null,
		...input.commits.slice(-2).map((line) => `Коммит ${line}`),
		input.pr ? prLine(input.pr) : null,
	];

	return facts
		.filter((line): line is string => line !== null && line.trim() !== "")
		.slice(0, MAX_FACTS)
		.map((line) => clipLine(line));
};
