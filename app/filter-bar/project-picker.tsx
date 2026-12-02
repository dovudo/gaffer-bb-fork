import { useCallback, useRef, useState } from "react";
import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import { type Filters, pickerLabel, toggleFilter } from "../../src/ui/index.js";
import {
	useOutsideClose,
	useOverlayEscape,
	useProjects,
} from "../shared/index.js";
import { ProjectList } from "./project-list.js";

// The toolbar's project picker; it took the place of the project chips (ADR 0058). It says which projects the
// board shows. On «Все проекты» a press on a project narrows the board to it (several can be on), «↗» opens
// that project's own board; on a project's board a press goes to the other project.
export const ProjectPicker = (props: {
	tracker: Tracker | null;
	trackers: readonly Tracker[] | null;
	filters: Filters;
	setFilters: (filters: Filters) => void;
	onProject: (trackerId: string) => void;
}) => {
	const projects = useProjects();
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);
	const { filters, setFilters } = props;
	const all = isAllTracker(props.tracker?.id);
	const allId = (props.trackers ?? []).find((item) =>
		isAllTracker(item.id),
	)?.id;
	const picked = projects.trackers.filter((item) =>
		all ? filters.projects.includes(item.id) : item.id === props.tracker?.id,
	);
	const go = (trackerId: string) => {
		close();

		if (trackerId !== props.tracker?.id) {
			props.onProject(trackerId);
		}
	};

	useOutsideClose(open, root, close);
	useOverlayEscape(open, close);

	return (
		<div ref={root} className="relative">
			<button
				type="button"
				aria-haspopup="listbox"
				aria-expanded={open}
				title="Проекты на доске"
				onClick={() => setOpen(!open)}
				className={`inline-flex h-7 max-w-[13rem] items-center gap-1.5 rounded-md border px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${picked.length > 0 && all ? "border-primary/60 bg-accent" : "border-border hover:bg-accent"}`}
			>
				{picked.slice(0, 3).map((item) => (
					<span
						key={item.id}
						aria-hidden
						className="size-2 shrink-0 rounded-full"
						style={{ backgroundColor: projects.tagOf(item.id)?.color }}
					/>
				))}
				<span className="truncate">
					{pickerLabel(props.tracker, all, picked)}
				</span>
				<span aria-hidden className="text-[9px] text-muted-foreground">
					▼
				</span>
			</button>
			{open && (
				<ProjectList
					all={all}
					picked={picked.map((item) => item.id)}
					onAll={() =>
						all ? setFilters({ ...filters, projects: [] }) : allId && go(allId)
					}
					onPick={(trackerId) =>
						all
							? setFilters(toggleFilter(filters, "project", trackerId))
							: go(trackerId)
					}
					onOpen={all ? go : undefined}
				/>
			)}
		</div>
	);
};
