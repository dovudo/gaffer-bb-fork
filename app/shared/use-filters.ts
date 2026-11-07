import { useCallback, useMemo, useState } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import {
	applyFilters,
	type Filters,
	labelsOf,
	NO_FILTERS,
	toggleFilter,
} from "../../src/ui/index.js";

// Toolbar filters of the Gaffer page. Kept for this page visit only; unlike the panel
// width and collapsed columns they are not persisted.
export const useFilters = (rows: readonly BoardRow[] | null) => {
	const [filters, setFilters] = useState<Filters>(NO_FILTERS);
	const labels = useMemo(() => labelsOf(rows), [rows]);
	const visible = useMemo(
		() => (rows === null ? [] : applyFilters(rows, filters)),
		[rows, filters],
	);
	// Stable, so memoised cards keep their props.
	const filterEpic = useCallback(
		(key: string) =>
			setFilters((current) => toggleFilter(current, "epic", key)),
		[],
	);

	return { filters, setFilters, labels, visible, filterEpic };
};
