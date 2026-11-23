import { type Filters, toggleFilter } from "../../src/ui/index.js";
import { PillTone, pillClass } from "../shared/index.js";

// "Questions: N": how many questions wait for the owner; a press shows only the cards that have one, a second
// press shows all (ADR 0057). Sits next to "Needs you".
export const QuestionsCount = (props: {
	count: number;
	filters: Filters;
	setFilters: (filters: Filters) => void;
}) => {
	const { filters } = props;

	return (
		<button
			type="button"
			aria-pressed={filters.questions}
			title={
				filters.questions
					? "Show all cards"
					: "Only cards with a question for you"
			}
			onClick={() => props.setFilters(toggleFilter(filters, "questions"))}
			className={pillClass(PillTone.Sky, props.count, filters.questions)}
		>
			Questions: {props.count}
		</button>
	);
};
