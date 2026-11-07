import type { RefObject } from "react";
import {
	clearFilters,
	type Filters,
	isFiltered,
	toggleFilter,
} from "../../src/ui/index.js";
import { Button, CONTROL, FilterChip } from "../shared/index.js";
import { FilterMenus } from "./menus.js";

// The toolbar's filter controls: the text box (focused with /), the Priority and Label
// chips, the Epic chip while an epic is picked, "Hide done/canceled", and Clear.
export const FilterBar = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
	labels: readonly string[];
	search: RefObject<HTMLInputElement | null>;
}) => {
	const { filters, setFilters } = props;
	const { epic } = filters;

	return (
		<>
			<input
				ref={props.search}
				type="search"
				placeholder="Filter…  /"
				aria-label="Filter by key or title"
				value={filters.text}
				onChange={(event) =>
					setFilters({ ...filters, text: event.target.value })
				}
				className={`${CONTROL} w-48`}
			/>
			<FilterMenus
				filters={filters}
				setFilters={setFilters}
				labels={props.labels}
			/>
			{epic !== null && (
				<FilterChip
					label={`Epic ${epic}`}
					active
					onClick={() => setFilters(toggleFilter(filters, "epic", epic))}
				/>
			)}
			<FilterChip
				label="Hide done/canceled"
				active={filters.hideClosed}
				onClick={() => setFilters(toggleFilter(filters, "hideClosed"))}
			/>
			{isFiltered(filters) && (
				<Button tone="ghost" onClick={() => setFilters(clearFilters())}>
					Clear
				</Button>
			)}
		</>
	);
};
