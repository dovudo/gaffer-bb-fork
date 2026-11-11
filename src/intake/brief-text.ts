import { Priority } from "../contract/index.js";
import type { Brief } from "./types.js";

const list = (title: string, items: readonly string[]) =>
	items.length === 0
		? []
		: [`## ${title}`, ...items.map((item) => `- ${item}`), ""];

// The brief of a goal as the planner's notes: everything the interview decided that the one-paragraph goal
// does not carry. The criteria are the owner's "done"; the planner turns them into the acceptance of its tasks.
export const goalNotes = (brief: Brief): string => {
	const { contract } = brief;

	return [
		"## Context",
		brief.description,
		"",
		...list(
			"Done when (agreed with the owner)",
			contract.criteria.map(
				(item) =>
					`${item.text}${item.priority === Priority.Want ? " (want)" : ""} (check, ${item.check.kind}: ${item.check.how})`,
			),
		),
		...list(
			"Never done by the pipeline, a person does it",
			contract.gates.map((item) => `${item.kind}: ${item.note}`),
		),
		...list("Out of scope", contract.outOfScope),
		...list("Assumptions made for the owner", contract.assumptions),
		...list(
			"Risks considered (and what handles them)",
			brief.risks.map((item) => `${item.risk} (handled by: ${item.handledBy})`),
		),
		...(contract.runbook ? ["## How to run and verify", contract.runbook] : []),
	]
		.join("\n")
		.trim();
};
