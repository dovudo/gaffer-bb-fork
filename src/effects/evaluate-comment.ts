import {
	type Contract,
	CriterionStatus,
	isWant,
	WANT_MARK,
	wantsOf,
} from "../contract/index.js";
import {
	analysisText,
	Drift,
	type Route,
	type Verdict,
} from "../evaluator/index.js";

const MAX_EVIDENCE = 300;

const criteriaLines = (value: Contract) =>
	value.criteria
		.map((item) => {
			const evidence = item.evidence
				? ` - ${item.evidence.replace(/\s+/g, " ").slice(0, MAX_EVIDENCE)}`
				: "";

			return `- ${item.id} [${item.status}] ${item.text}${isWant(item) ? WANT_MARK : ""}${evidence}`;
		})
		.join("\n");

// Wants not met when the task is done: reported, never blocking (ADR 0062).
export const unmetWants = (value: Contract): string[] =>
	wantsOf(value)
		.filter((item) => item.status !== CriterionStatus.Passed)
		.map((item) => item.id);

const headline = (route: Route, value: Contract): string => {
	const unmet = unmetWants(value);
	const wants = unmet.length > 0 ? ` (wants not met: ${unmet.join(", ")})` : "";

	switch (route.to) {
		case "done":
			return wants && !route.human
				? `all must criteria passed${wants}`
				: route.human
					? `all criteria are checked; a person must act before it is finished${route.why ? ` (${route.why})` : ""}${wants}`
					: "all criteria passed";
		case "rework":
			return "criteria are still open, the builder goes on";
		case "wait":
			return `waiting until ${route.until} (${route.waitFor})`;
		case "human":
			return route.reason.replace(/^Evaluator:? ?/, "");
	}
};

type Input = {
	round: number;
	maxRounds: number;
	route: Route;
	verdict: Verdict;
	after: Contract;
	// The question this verdict put to the owner (ADR 0057), when it did.
	asked?: { id: number; blocking: boolean; text: string } | null;
	// Who judged when it was not the first candidate, and why the earlier ones did not.
	substitute: string;
};

// The durable comment of a round: the verdict, the criteria with their evidence, drift and the instructions.
export const evaluationComment = (input: Input): string => {
	const { verdict: report } = input;
	const lines = [
		`**Evaluator · round ${input.round}/${input.maxRounds}: ${headline(input.route, input.after)}.**`,
		...(input.substitute ? [input.substitute] : []),
		criteriaLines(input.after),
		...(report.drift === Drift.None
			? []
			: [`Drift (${report.drift}): ${report.driftNote ?? "see the criteria"}`]),
		...(report.analysis
			? [`Analysis (IS / IS NOT):\n${analysisText(report.analysis)}`]
			: []),
		...(input.asked
			? [
					`Question #${input.asked.id} for the owner (${input.asked.blocking ? "blocks the task" : "does not block, the work goes on"}): ${input.asked.text}`,
				]
			: []),
		...(input.route.to === "rework" ? [`Next: ${input.route.next}`] : []),
	];

	return lines.join("\n\n");
};
