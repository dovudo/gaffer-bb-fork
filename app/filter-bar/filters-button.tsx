import { useCallback, useRef, useState } from "react";
import {
	type Filters,
	filterCount,
	NO_FILTERS,
	toggleFilter,
} from "../../src/ui/index.js";
import {
	Button,
	FilterChip,
	useOutsideClose,
	useOverlayEscape,
} from "../shared/index.js";
import { FilterMenus } from "./menus.js";

// «Фильтры»: Priority, Label and «Hide done/canceled» in one popover; the button counts the ones that are on.
export const FiltersButton = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
	labels: readonly string[];
}) => {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);
	const { filters, setFilters } = props;
	const count = filterCount(filters);

	useOutsideClose(open, root, close);
	useOverlayEscape(open, close);

	return (
		<div ref={root} className="relative">
			<button
				type="button"
				aria-haspopup="true"
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${count > 0 ? "border-primary/60 bg-accent text-foreground" : "border-border text-muted-foreground hover:bg-accent hover:text-foreground"}`}
			>
				Фильтры
				{count > 0 && (
					<span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
						{count}
					</span>
				)}
			</button>
			{open && (
				<fieldset
					aria-label="Фильтры"
					className="absolute left-0 top-8 z-30 flex w-64 flex-wrap items-center gap-1.5 rounded-md border border-border bg-popover p-2 text-xs text-popover-foreground shadow-md"
				>
					<FilterMenus
						filters={filters}
						setFilters={setFilters}
						labels={props.labels}
					/>
					<FilterChip
						label="Hide done/canceled"
						active={filters.hideClosed}
						onClick={() => setFilters(toggleFilter(filters, "hideClosed"))}
					/>
					{count > 0 && (
						<Button
							tone="ghost"
							className="ml-auto"
							onClick={() =>
								setFilters({
									...filters,
									priority: NO_FILTERS.priority,
									label: NO_FILTERS.label,
									hideClosed: NO_FILTERS.hideClosed,
								})
							}
						>
							Сбросить
						</Button>
					)}
				</fieldset>
			)}
		</div>
	);
};
