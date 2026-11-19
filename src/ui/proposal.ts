import { Priority } from "../contract/index.js";
import type { Brief } from "../intake/types.js";

export type CriterionLine = { id: string; text: string; how: string };

// The proposed criteria split as the panel shows them: MUST first, then WANT (ADR 0062).
export const criteriaLines = (
	brief: Brief,
): { must: CriterionLine[]; want: CriterionLine[] } => {
	const line = (item: Brief["contract"]["criteria"][number]) => ({
		id: item.id,
		text: item.text,
		how: `${item.check.kind}: ${item.check.how}`,
	});
	const wants = brief.contract.criteria.filter(
		(item) => item.priority === Priority.Want,
	);

	return {
		must: brief.contract.criteria
			.filter((item) => item.priority !== Priority.Want)
			.map(line),
		want: wants.map(line),
	};
};

export const gateLines = (brief: Brief): string[] =>
	brief.contract.gates.map((gate) => `${gate.kind}: ${gate.note}`);

// Enter on the focused section itself is Accept; Enter inside a button, field or the editor is theirs.
export const acceptsEnter = (event: {
	key: string;
	target: unknown;
	currentTarget: unknown;
	shiftKey?: boolean;
}): boolean =>
	event.key === "Enter" &&
	event.target === event.currentTarget &&
	event.shiftKey !== true;
