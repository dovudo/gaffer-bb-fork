import { type Filters, toggleFilter } from "../../src/ui/index.js";
import { PillTone, pillClass } from "../shared/index.js";

// "Needs you: N" — how many cards wait on a person; a press shows only them, a second press shows all.
export const NeedsYouCount = (props: {
	count: number;
	filters: Filters;
	setFilters: (filters: Filters) => void;
}) => {
	const { filters } = props;

	return (
		<button
			type="button"
			aria-pressed={filters.attention}
			title={
				filters.attention ? "Show all cards" : "Only cards that need attention"
			}
			onClick={() => props.setFilters(toggleFilter(filters, "attention"))}
			className={pillClass(PillTone.Amber, props.count, filters.attention)}
		>
			Needs you: {props.count}
		</button>
	);
};
