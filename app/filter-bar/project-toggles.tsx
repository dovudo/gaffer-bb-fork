import type { Tracker } from "../../src/board/ui.js";
import { type Filters, splitChips, toggleFilter } from "../../src/ui/index.js";
import { type ProjectTag, tint, useProjects } from "../shared/index.js";
import { ProjectMenu } from "./project-menu.js";

const Chip = (props: {
	tracker: Tracker;
	tag: ProjectTag;
	active: boolean;
	onToggle: () => void;
}) => {
	const { tag } = props;

	return (
		<button
			type="button"
			aria-pressed={props.active}
			title={`Show only ${tag.name} (${tag.bbProjectId}); press again to clear`}
			onClick={props.onToggle}
			className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			style={{
				borderColor: tag.color,
				backgroundColor: props.active ? tint(tag.color, 35) : "transparent",
			}}
		>
			<span
				aria-hidden
				className="size-2 rounded-full"
				style={{ backgroundColor: tag.color }}
			/>
			{tag.prefix}
		</button>
	);
};

// On the "all projects" board: one coloured toggle per project while there are up to six; with more, the five
// busiest (the selected ones always) and a "+N" menu with a search for the rest. A press narrows the board to
// the project, a second press drops it again; several can be on at once.
export const ProjectToggles = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
}) => {
	const projects = useProjects();
	const { filters, setFilters } = props;

	if (!projects.all || projects.trackers.length === 0) {
		return null;
	}

	const { shown, more } = splitChips(
		projects.trackers,
		projects.counts,
		filters.projects,
	);
	const toggle = (id: string) =>
		setFilters(toggleFilter(filters, "project", id));

	return (
		<fieldset aria-label="Projects" className="flex flex-wrap gap-1">
			{shown.map((tracker) => {
				const tag = projects.tagOf(tracker.id);

				return tag ? (
					<Chip
						key={tracker.id}
						tracker={tracker}
						tag={tag}
						active={filters.projects.includes(tracker.id)}
						onToggle={() => toggle(tracker.id)}
					/>
				) : null;
			})}
			{more.length > 0 && (
				<ProjectMenu
					extra={more.length}
					selected={filters.projects}
					onToggle={toggle}
				/>
			)}
		</fieldset>
	);
};
