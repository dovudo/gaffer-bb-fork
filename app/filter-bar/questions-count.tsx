import { type Filters, toggleFilter } from "../../src/ui/index.js";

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
			className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
				props.count > 0
					? "border-sky-400/70 text-sky-500"
					: "border-border text-muted-foreground"
			} ${filters.questions ? "bg-sky-400/20" : ""}`}
		>
			Questions: {props.count}
		</button>
	);
};
