import { type Filters, toggleFilter } from "../../src/ui/index.js";
import { PillTone, pillClass } from "../shared/index.js";

// "Review: N": finished results that wait for the owner's verdict (ADR 0082); a press shows only them, a second
// press shows all. Sits next to "Needs you".
export const ReviewCount = (props: {
	count: number;
	filters: Filters;
	setFilters: (filters: Filters) => void;
}) => {
	const { filters } = props;

	return (
		<button
			type="button"
			aria-pressed={filters.review}
			title={
				filters.review ? "Show all cards" : "Only results that wait for review"
			}
			onClick={() => props.setFilters(toggleFilter(filters, "review"))}
			className={pillClass(PillTone.Blue, props.count, filters.review)}
		>
			Review: {props.count}
		</button>
	);
};
