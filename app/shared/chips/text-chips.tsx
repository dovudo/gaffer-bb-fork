import { stageCaption } from "../../../src/ui/index.js";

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
// A stage with a caption (pr_open: "PR waits for a check") shows it instead of its id.
export const StatusText = (props: { stage: string }) => (
	<span title="Status">
		{stageCaption(props.stage) || props.stage.replaceAll("_", " ")}
	</span>
);
