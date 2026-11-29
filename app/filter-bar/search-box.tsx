import { type RefObject, useState } from "react";
import { type Filters, searchExpanded } from "../../src/ui/index.js";
import { SearchIcon } from "../shared/index.js";

// The filter box folded to a search icon (ADR 0090). It is one input under the icon, so a click on the icon and
// the page's «/» both focus it, which opens it; it stays open while it has text.
export const SearchBox = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
	search: RefObject<HTMLInputElement | null>;
}) => {
	const { filters } = props;
	const [focused, setFocused] = useState(false);
	const open = searchExpanded(focused, filters.text);

	return (
		<div className="relative shrink-0">
			<span className="pointer-events-none absolute left-[7px] top-1/2 -translate-y-1/2 text-muted-foreground">
				<SearchIcon />
			</span>
			<input
				ref={props.search}
				type="search"
				placeholder={open ? "Filter…  /" : undefined}
				aria-label="Filter by key or title"
				title={open ? undefined : "Filter by key or title (/)"}
				value={filters.text}
				onFocus={() => setFocused(true)}
				onBlur={() => setFocused(false)}
				onChange={(event) =>
					props.setFilters({ ...filters, text: event.target.value })
				}
				className={`h-7 rounded-md border border-border bg-transparent text-xs transition-[width] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${open ? "w-40 pl-7 pr-2" : "w-7 cursor-pointer pl-6 pr-0 hover:bg-accent"}`}
			/>
		</div>
	);
};
