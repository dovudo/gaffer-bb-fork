import type { TaskDetail } from "../../../src/board/ui.js";
import { goalSpendLine } from "../../../src/ui/index.js";
import { Section } from "../section/index.js";

// A goal's tokens in its panel (ADR 0076): the total of its tasks against the goal's budget.
export const GoalSpendSection = (props: {
	spend: NonNullable<TaskDetail["goalSpend"]>;
}) => (
	<Section title="Токены цели">
		<p className="text-xs">{goalSpendLine(props.spend)}</p>
	</Section>
);
