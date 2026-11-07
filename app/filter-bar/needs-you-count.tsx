import { type Filters, toggleFilter } from "../../src/ui/index.js";

// "Нужно вам: N" — how many cards wait on a person; a press shows only them, a second press shows all.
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
				filters.attention
					? "Показать все карточки"
					: "Только требующие внимания"
			}
			onClick={() => props.setFilters(toggleFilter(filters, "attention"))}
			className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
				props.count > 0
					? "border-amber-400/70 text-amber-500"
					: "border-border text-muted-foreground"
			} ${filters.attention ? "bg-amber-400/20" : ""}`}
		>
			Нужно вам: {props.count}
		</button>
	);
};
