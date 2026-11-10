import { type ReactNode, useCallback, useRef, useState } from "react";
import {
	BadgeTone,
	countsText,
	healthBadge,
	searchProjects,
	stepOption,
} from "../../src/ui/index.js";
import {
	FilterChip,
	useOutsideClose,
	useOverlayEscape,
	useProjects,
} from "../shared/index.js";

const DOT: Record<BadgeTone, string> = {
	[BadgeTone.Ok]: "bg-emerald-500",
	[BadgeTone.Bad]: "bg-destructive",
	[BadgeTone.Warn]: "bg-amber-400",
	[BadgeTone.Muted]: "bg-muted-foreground",
};

// The "+N" chip: a searchable multi-select of every project. Focus stays in the search box; the arrows move
// the active row, Enter toggles it, Escape closes. Each row shows the colour, prefix, name, counts and a
// health dot.
export const ProjectMenu = (props: {
	extra: number;
	selected: readonly string[];
	onToggle: (trackerId: string) => void;
}): ReactNode => {
	const projects = useProjects();
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [active, setActive] = useState(0);
	const root = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);
	const found = searchProjects(projects.trackers, query);
	const current = found[Math.min(active, found.length - 1)];

	useOutsideClose(open, root, close);
	useOverlayEscape(open, close);

	return (
		<div ref={root} className="relative">
			<FilterChip
				label={`+${props.extra}`}
				active={false}
				expanded={open}
				onClick={() => setOpen(!open)}
			/>
			{open && (
				<div className="absolute left-0 top-7 z-30 w-80 rounded-md border border-border bg-popover p-1 text-xs text-popover-foreground shadow-md">
					<input
						// biome-ignore lint/a11y/noAutofocus: the menu opens on a click and takes the typing
						autoFocus
						type="search"
						role="combobox"
						aria-expanded
						aria-controls="project-menu-list"
						aria-activedescendant={
							current ? `project-opt-${current.id}` : undefined
						}
						aria-label="Search projects"
						placeholder="Search projects"
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setActive(0);
						}}
						onKeyDown={(event) => {
							if (event.key === "Enter" && current) {
								event.preventDefault();
								props.onToggle(current.id);
							} else if (
								["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
							) {
								event.preventDefault();
								setActive(stepOption(active, event.key, found.length));
							}
						}}
						className="mb-1 h-7 w-full rounded border border-border bg-transparent px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					/>
					<div
						id="project-menu-list"
						role="listbox"
						aria-multiselectable
						aria-label="Projects"
						className="max-h-64 overflow-auto"
					>
						{found.length === 0 && (
							<p className="px-2 py-1 text-muted-foreground">
								No project matches
							</p>
						)}
						{found.map((tracker) => {
							const tag = projects.tagOf(tracker.id);
							const tone = healthBadge(tracker.health)?.tone;
							const picked = props.selected.includes(tracker.id);

							return (
								<div
									key={tracker.id}
									role="option"
									id={`project-opt-${tracker.id}`}
									aria-selected={picked}
									title={tracker.projectId}
									tabIndex={-1}
									onClick={() => props.onToggle(tracker.id)}
									onKeyDown={(event) =>
										event.key === "Enter" && props.onToggle(tracker.id)
									}
									onMouseDown={(event) => event.preventDefault()}
									className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-accent ${tracker.id === current?.id ? "bg-accent" : ""}`}
								>
									<span aria-hidden className="w-3 text-center">
										{picked ? "✓" : ""}
									</span>
									<span
										aria-hidden
										className="size-2.5 shrink-0 rounded-full"
										style={{ backgroundColor: tag?.color }}
									/>
									<span className="font-mono">{tracker.prefix}</span>
									<span className="truncate">{tracker.projectName}</span>
									<span className="ml-auto whitespace-nowrap text-muted-foreground">
										{countsText(projects.counts[tracker.id])}
									</span>
									{tone && (
										<span
											role="img"
											aria-label={healthBadge(tracker.health)?.label}
											title={healthBadge(tracker.health)?.tip}
											className={`size-2 shrink-0 rounded-full ${DOT[tone]}`}
										/>
									)}
								</div>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
};
