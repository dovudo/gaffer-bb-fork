import type { ReactNode } from "react";

export interface FilterOption {
	value: string;
	label: string;
	icon?: ReactNode;
	// Shown on hover, e.g. the bb project a tracker is linked to.
	hint?: string;
}

export const OptionList = (props: {
	options: readonly FilterOption[];
	value: string;
	onPick: (value: string) => void;
}) => (
	<ul className="absolute left-0 top-7 z-30 max-h-64 min-w-36 overflow-auto rounded-md border border-border bg-popover p-1 text-xs text-popover-foreground shadow-md">
		{props.options.length === 0 && (
			<li className="px-2 py-1 text-muted-foreground">None</li>
		)}
		{props.options.map((option) => (
			<li key={option.value}>
				<button
					type="button"
					aria-pressed={option.value === props.value}
					title={option.hint}
					onClick={() => props.onPick(option.value)}
					className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${option.value === props.value ? "bg-accent" : ""}`}
				>
					{option.icon}
					{option.label}
					{option.hint && (
						<span className="ml-auto pl-3 font-mono text-[10px] text-muted-foreground">
							{option.hint}
						</span>
					)}
				</button>
			</li>
		))}
	</ul>
);
