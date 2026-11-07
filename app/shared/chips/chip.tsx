import type { ReactNode } from "react";

// A rounded pill for one header property.
export const Chip = (props: { children: ReactNode; title?: string }) => (
	<span
		title={props.title}
		className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-muted/40 px-2 text-xs text-foreground"
	>
		{props.children}
	</span>
);
