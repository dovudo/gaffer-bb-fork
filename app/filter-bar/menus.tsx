import { type Filters, PRIORITIES, toggleFilter } from "../../src/ui/index.js";
import { FilterMenu, PriorityIcon } from "../shared/index.js";

// The Priority and Label pickers; picking a value toggles it in the filters.
export const FilterMenus = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
	labels: readonly string[];
}) => {
	const { filters, setFilters } = props;

	return (
		<>
			<FilterMenu
				label="Priority"
				value={filters.priority}
				options={PRIORITIES.map((item) => ({
					value: item,
					label: item,
					icon: <PriorityIcon priority={item} />,
				}))}
				onPick={(value) => setFilters(toggleFilter(filters, "priority", value))}
			/>
			<FilterMenu
				label="Label"
				value={filters.label}
				options={props.labels.map((item) => ({ value: item, label: item }))}
				onPick={(value) => setFilters(toggleFilter(filters, "label", value))}
			/>
		</>
	);
};
