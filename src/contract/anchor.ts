import { hasWants, isWant, WANT_MARK } from "./priority.js";
import type { Contract, Criterion } from "./types.js";

const bullets = (lines: readonly string[], none: string) =>
	lines.length === 0 ? none : lines.map((line) => `- ${line}`).join("\n");

const WANT_NOTE =
	"Criteria marked (want) are nice to have: try them, but the task is done when every criterion without that mark passes.";

const criterionLine = (item: Criterion) =>
	`${item.id} [${item.status}] ${item.text}${isWant(item) ? WANT_MARK : ""} (check: ${item.check.kind}: ${item.check.how})`;

// The immutable anchor of a builder's prompt, built by code from the contract and never retold by a model:
// the goal, what is out of scope, the criteria with their statuses and the gates.
export const anchorBlock = (value: Contract): string =>
	[
		`### Goal (fixed: do not redefine it)\n\n${value.goal}`,
		`### Out of scope (fixed: do not touch)\n\n${bullets(value.outOfScope, "Nothing is listed.")}`,
		`### Criteria\n\n${bullets(value.criteria.map(criterionLine), "None.")}${hasWants(value) ? `\n\n${WANT_NOTE}` : ""}`,
		`### Gates (a person does these; never perform them yourself)\n\n${bullets(
			value.gates.map((item) => `${item.kind}: ${item.note}`),
			"None.",
		)}`,
	].join("\n\n");
