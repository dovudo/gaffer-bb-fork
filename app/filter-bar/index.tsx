import type { RefObject } from "react";
import {
	clearFilters,
	type Filters,
	isFiltered,
	toggleFilter,
} from "../../src/ui/index.js";
import { Button, FilterChip } from "../shared/index.js";
import { FiltersButton } from "./filters-button.js";
import { SearchBox } from "./search-box.js";

export { NeedsYouCount } from "./needs-you-count.js";
export { ProjectPicker } from "./project-picker.js";
export { QuestionsCount } from "./questions-count.js";
export { ReviewCount } from "./review-count.js";
export { SoundToggle } from "./sound-toggle.js";
export { WaitingChip } from "./waiting-chip.js";

// The left half of the toolbar's filters: the text box folded to a search icon (opened with /), «Фильтры»
// (Priority, Label, Hide done/canceled), the Epic chip while an epic is picked, and Clear while anything is filtered.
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
			<SearchBox
				filters={filters}
				setFilters={setFilters}
				search={props.search}
			/>
			<FiltersButton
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
			{isFiltered(filters) && (
				<Button tone="ghost" onClick={() => setFilters(clearFilters())}>
					Clear
				</Button>
			)}
		</>
	);
};
