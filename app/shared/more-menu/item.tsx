// One entry of a "⋯" menu: a full-width row with an optional muted second line (a run's progress, a state).
export const MenuItem = (props: {
	label: string;
	sub?: string | null;
	onClick: () => void;
	disabled?: boolean;
	pressed?: boolean;
	title?: string;
}) => (
	<button
		type="button"
		disabled={props.disabled}
		aria-pressed={props.pressed}
		title={props.title}
		onClick={props.onClick}
		className={`flex w-full flex-col items-start gap-0.5 rounded px-2 py-1.5 text-left text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${props.pressed ? "bg-accent" : ""}`}
	>
		<span className="font-medium">{props.label}</span>
		{props.sub && (
			<span className="text-[11px] text-muted-foreground">{props.sub}</span>
		)}
	</button>
);
