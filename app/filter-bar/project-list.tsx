import { useState } from "react";
import {
	ALL_PROJECTS,
	searchProjects,
	stepOption,
} from "../../src/ui/index.js";
import { useProjects } from "../shared/index.js";
import { ProjectRow } from "./project-row.js";

const ALL_ROW = "project-opt-all";

// The picker's popover: a search box that keeps the focus (the arrows move the active row, Enter presses it),
// «Все проекты», then every project.
export const ProjectList = (props: {
	all: boolean;
	picked: readonly string[];
	onAll: () => void;
	onPick: (trackerId: string) => void;
	onOpen: ((trackerId: string) => void) | undefined;
}) => {
	const projects = useProjects();
	const [query, setQuery] = useState("");
	const [active, setActive] = useState(0);
	const found = searchProjects(projects.trackers, query);
	// Row 0 is «Все проекты» while nothing is searched.
	const head = query.trim() === "" ? 1 : 0;
	const size = found.length + head;
	const index = Math.min(active, size - 1);
	const current = index < head ? null : found[index - head];
	const press = () => (current ? props.onPick(current.id) : props.onAll());

	return (
		<div className="absolute left-0 top-8 z-30 w-80 rounded-md border border-border bg-popover p-1 text-xs text-popover-foreground shadow-md">
			<input
				// biome-ignore lint/a11y/noAutofocus: the picker opens on a press and takes the typing
				autoFocus
				type="search"
				role="combobox"
				aria-expanded
				aria-controls="project-picker-list"
				aria-activedescendant={current ? `project-opt-${current.id}` : ALL_ROW}
				aria-label="Найти проект"
				placeholder="Найти проект"
				value={query}
				onChange={(event) => {
					setQuery(event.target.value);
					setActive(0);
				}}
				onKeyDown={(event) => {
					if (event.key === "Enter" && size > 0) {
						event.preventDefault();
						press();
					} else if (
						["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
					) {
						event.preventDefault();
						setActive(stepOption(index, event.key, size));
					}
				}}
				className="mb-1 h-7 w-full rounded border border-border bg-transparent px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			<div
				id="project-picker-list"
				role="listbox"
				aria-multiselectable={props.all}
				aria-label="Проекты"
				className="max-h-72 overflow-auto"
			>
				{head === 1 && (
					<div
						role="option"
						id={ALL_ROW}
						aria-selected={props.all && props.picked.length === 0}
						tabIndex={-1}
						onClick={props.onAll}
						onKeyDown={(event) => event.key === "Enter" && props.onAll()}
						onMouseDown={(event) => event.preventDefault()}
						className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-accent ${index === 0 ? "bg-accent" : ""}`}
					>
						<span aria-hidden className="w-3 text-center">
							{props.all && props.picked.length === 0 ? "✓" : ""}
						</span>
						{ALL_PROJECTS}
					</div>
				)}
				{found.length === 0 && (
					<p className="px-2 py-1 text-muted-foreground">Такого проекта нет</p>
				)}
				{found.map((tracker, row) => (
					<ProjectRow
						key={tracker.id}
						tracker={tracker}
						picked={props.picked.includes(tracker.id)}
						active={row + head === index}
						onPick={() => props.onPick(tracker.id)}
						onOpen={props.onOpen && (() => props.onOpen?.(tracker.id))}
					/>
				))}
			</div>
		</div>
	);
};
