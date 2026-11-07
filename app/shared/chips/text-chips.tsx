export const LabelChip = (props: { label: string }) => (
	<span className="whitespace-nowrap rounded border border-border px-1.5 font-mono text-[10.5px] leading-4 text-muted-foreground">
		{props.label}
	</span>
);

// The author's initial in a circle.
export const Avatar = (props: { name: string }) => (
	<span
		aria-hidden
		className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-medium uppercase text-foreground"
	>
		{props.name.trim().charAt(0) || "?"}
	</span>
);

// The task's stage id as words: row.stage, which keeps a custom stage the stored status lacks (ADR 0022).
export const StatusText = (props: { stage: string }) => (
	<span title="Status">{props.stage.replaceAll("_", " ")}</span>
);
