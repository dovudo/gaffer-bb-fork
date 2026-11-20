import type { BoardRow } from "../../src/board/ui.js";
import { goalSpendLine } from "../../src/ui/index.js";

// A goal's tokens under its progress, on the card and in the panel (ADR 0076); amber once a task nears its budget
// or the goal passes its own.
export const GoalSpend = (props: {
	spend: NonNullable<BoardRow["goalSpend"]>;
}) => {
	const { spend } = props;
	const warn =
		spend.nearLimit > 0 ||
		(spend.budget !== null && spend.total >= spend.budget * 0.8);

	return (
		<p
			className={`text-[11px] ${warn ? "text-amber-500" : "text-muted-foreground"}`}
			title="Токены всех задач цели"
		>
			{goalSpendLine(spend)}
		</p>
	);
};
