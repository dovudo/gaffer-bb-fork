import { type ReactNode, useCallback, useRef, useState } from "react";
import type { Tracker } from "../../src/board/ui.js";
import { managerLists, trackerColor } from "../../src/ui/index.js";
import {
	Button,
	useOutsideClose,
	useOverlayEscape,
	useProjects,
} from "../shared/index.js";
import { ArchivedSection } from "./archived-section.js";
import { NewProjectForm } from "./new-project-form.js";
import { ProjectRow } from "./project-row.js";
import { useManagerData } from "./use-manager-data.js";

export const ProjectsPanel = (props: { close: () => void }): ReactNode => {
	const { trackers, counts, error, refresh } = useManagerData();
	const projects = useProjects();
	const lists = managerLists(trackers ?? []);
	// The server's colour index, so the colours match the board's chips.
	const colorOf = (tracker: Tracker) => trackerColor(tracker, 0);
	// After a write: this panel's list and the page's own list are fetched again.
	const changed = useCallback(() => {
		void refresh();
		projects.reload();
	}, [refresh, projects.reload]);

	return (
		<section
			aria-label="Projects"
			className="fixed right-4 top-24 z-50 flex max-h-[calc(100vh-7rem)] w-[40rem] max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
		>
			<header className="flex items-center gap-2">
				<h2 className="text-sm font-semibold">Projects</h2>
				<Button tone="ghost" className="ml-auto" onClick={props.close}>
					Close
				</Button>
			</header>
			{error && (
				<p role="alert" className="text-destructive">
					{error}
				</p>
			)}
			{trackers === null && !error && (
				<p className="text-muted-foreground">Loading…</p>
			)}
			<ul className="flex flex-col gap-1.5">
				{lists.active.map((tracker) => (
					<ProjectRow
						key={tracker.id}
						tracker={tracker}
						counts={counts[tracker.id]}
						color={colorOf(tracker)}
						changed={changed}
						close={props.close}
					/>
				))}
			</ul>
			{trackers !== null && lists.active.length === 0 && (
				<p className="text-muted-foreground">No active projects.</p>
			)}
			<NewProjectForm changed={changed} />
			<ArchivedSection
				trackers={lists.archived}
				colorOf={colorOf}
				changed={changed}
			/>
		</section>
	);
};

// The toolbar's "Projects" button and the panel it opens: Escape or a click outside closes it.
export const ProjectsButton = (props: { label?: string }): ReactNode => {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const close = useCallback(() => setOpen(false), []);

	useOutsideClose(open, root, close);
	useOverlayEscape(open, close);

	return (
		<div ref={root} className="relative">
			<Button aria-expanded={open} onClick={() => setOpen(!open)}>
				{props.label ?? "Projects"}
			</Button>
			{open && <ProjectsPanel close={close} />}
		</div>
	);
};
