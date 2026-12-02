import { useCallback, useEffect, useRef, useState } from "react";
import {
	Button,
	GearIcon,
	MenuItem,
	useOutsideClose,
	useOverlayEscape,
	useProjects,
} from "../shared/index.js";

// The gear on «Все проекты» (ADR 0090): it has no settings of its own, so a press lists the projects and a pick
// goes to that project with its Settings open.
export const SettingsPick = () => {
	const projects = useProjects();
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const box = useRef<HTMLFieldSetElement>(null);
	const close = useCallback(() => setOpen(false), []);

	useOutsideClose(open, root, close);
	useOverlayEscape(open, close);
	useEffect(() => {
		if (open) {
			box.current?.querySelector<HTMLElement>("button")?.focus();
		}
	}, [open]);

	return (
		<div ref={root} className="relative shrink-0">
			<Button
				aria-label="Settings"
				aria-haspopup="true"
				aria-expanded={open}
				title="Settings: pick a project"
				onClick={() => setOpen(!open)}
			>
				<GearIcon />
			</Button>
			{open && (
				<fieldset
					ref={box}
					aria-label="Settings of a project"
					className="absolute right-0 top-8 z-30 max-h-72 w-64 overflow-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md"
				>
					{projects.trackers.map((tracker) => (
						<MenuItem
							key={tracker.id}
							label={`${tracker.prefix} · ${tracker.projectName}`}
							onClick={() => {
								close();
								projects.openSettings(tracker.id);
							}}
						/>
					))}
				</fieldset>
			)}
		</div>
	);
};
