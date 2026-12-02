import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button, type ButtonTone } from "../button.js";
import { useOutsideClose } from "../filter-menu/use-outside-close.js";
import { useOverlayEscape } from "../hotkeys/index.js";

// The "⋯" button of an area's rare actions and the popover that holds them. Escape and a click outside
// close it; the focus moves to its first control and back to "⋯" on close.
export { MenuItem } from "./item.js";

export const MoreMenu = (props: {
	label: string;
	title?: string;
	// A small mark on the "⋯" itself, e.g. while a run started from the menu goes.
	badge?: ReactNode;
	// The "⋯" button's look: ghost inside an area, default on the toolbar beside the other buttons (phase E).
	tone?: ButtonTone;
	children: (close: () => void) => ReactNode;
}) => {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	const box = useRef<HTMLFieldSetElement>(null);
	const close = () => {
		setOpen(false);
		trigger.current?.focus();
	};

	useOutsideClose(open, root, () => setOpen(false));
	useOverlayEscape(open, close);
	useEffect(() => {
		if (open) {
			box.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
		}
	}, [open]);

	return (
		<div ref={root} className="relative inline-flex">
			<Button
				ref={trigger}
				tone={props.tone ?? "ghost"}
				aria-label={props.label}
				aria-haspopup="true"
				aria-expanded={open}
				title={props.title}
				onClick={() => setOpen(!open)}
			>
				⋯{props.badge}
			</Button>
			{open && (
				<fieldset
					ref={box}
					aria-label={props.label}
					className="absolute right-0 top-full z-20 mt-1 w-64 rounded-md border border-border bg-popover p-2 text-popover-foreground shadow-lg"
				>
					{props.children(close)}
				</fieldset>
			)}
		</div>
	);
};
