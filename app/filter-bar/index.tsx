import type { RefObject } from "react";
import {
	clearFilters,
	type Filters,
	isFiltered,
	toggleFilter,
} from "../../src/ui/index.js";
import { Button, CONTROL, FilterChip } from "../shared/index.js";
import { FilterMenus } from "./menus.js";
import { NeedsYouCount } from "./needs-you-count.js";
import { ProjectToggles } from "./project-toggles.js";
import { SoundToggle } from "./sound-toggle.js";

// The toolbar's filter controls: "Needs you: N" (only the cards that wait on a person), the text box
// (focused with /), the Priority and Label chips, the Epic chip while an epic is picked,
// "Hide done/canceled", the project toggles on the "all projects" board, and Clear.
export const FilterBar = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
	labels: readonly string[];
	search: RefObject<HTMLInputElement | null>;
	needsYou: number;
}) => {
	const { filters, setFilters } = props;
	const { epic } = filters;

	return (
		<>
			<NeedsYouCount
				count={props.needsYou}
				filters={filters}
				setFilters={setFilters}
			/>
			<SoundToggle />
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
			<ProjectToggles filters={filters} setFilters={setFilters} />
			{isFiltered(filters) && (
				<Button tone="ghost" onClick={() => setFilters(clearFilters())}>
					Clear
				</Button>
			)}
		</>
	);
};
