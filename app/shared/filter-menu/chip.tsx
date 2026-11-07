import type { ReactNode } from "react";

// A toolbar chip: dashed while idle, solid with the picked value and a clear button once set.
export const FilterChip = (props: {
	label: string;
	active: boolean;
	onClick: () => void;
	children?: ReactNode;
	expanded?: boolean;
}) => (
	<button
		type="button"
		aria-pressed={props.expanded === undefined ? props.active : undefined}
		aria-expanded={props.expanded}
		onClick={props.onClick}
		className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
			props.active
				? "border-primary/60 bg-accent text-foreground"
				: "border-dashed border-border text-muted-foreground hover:text-foreground"
		}`}
	>
		{props.label}
		{props.children}
	</button>
);
