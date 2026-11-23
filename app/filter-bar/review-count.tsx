import { type Filters, toggleFilter } from "../../src/ui/index.js";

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
			className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
				props.count > 0
					? "border-blue-400/70 text-blue-500"
					: "border-border text-muted-foreground"
			} ${filters.review ? "bg-blue-400/20" : ""}`}
		>
			Review: {props.count}
		</button>
	);
};
