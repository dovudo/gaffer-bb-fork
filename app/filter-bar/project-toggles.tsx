import { type Filters, toggleFilter } from "../../src/ui/index.js";
import { tint, useProjects } from "../shared/index.js";

// On the "all projects" board: one coloured toggle per project. A press narrows the board to it, a second
// press drops it again; several can be on at once.
export const ProjectToggles = (props: {
	filters: Filters;
	setFilters: (filters: Filters) => void;
}) => {
	const projects = useProjects();
	const { filters, setFilters } = props;

	if (!projects.all || projects.tags.length === 0) {
		return null;
	}

	return (
		<fieldset aria-label="Проекты" className="flex flex-wrap gap-1">
			{projects.tags.map((tag) => {
				const active = filters.projects.includes(tag.id);

				return (
					<button
						key={tag.id}
						type="button"
						aria-pressed={active}
						title={`Показать только ${tag.name} (${tag.bbProjectId}); ещё раз — снять`}
						onClick={() => setFilters(toggleFilter(filters, "project", tag.id))}
						className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						style={{
							borderColor: tag.color,
							backgroundColor: active ? tint(tag.color, 35) : "transparent",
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
			})}
		</fieldset>
	);
};
