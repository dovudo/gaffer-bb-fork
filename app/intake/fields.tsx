import { type ReactNode, useState } from "react";
import { linesOf } from "../../src/ui/index.js";
import { CONTROL } from "../shared/index.js";

export const AREA = `${CONTROL} h-auto w-full resize-y py-1.5`;

// A labelled field of the brief card.
export const Field = (props: {
	label: string;
	hint?: string;
	children: ReactNode;
}) => (
	// biome-ignore lint/a11y/noLabelWithoutControl: the control is `children`, wrapped by the label
	<label className="flex flex-col gap-1 text-xs">
		<span className="font-medium">{props.label}</span>
		{props.children}
		{props.hint && (
			<span className="text-[11px] text-muted-foreground">{props.hint}</span>
		)}
	</label>
);

// One line per item. The text is kept as typed (so a new line can be started) while the list is reported
// without blank lines.
export const LinesField = (props: {
	label: string;
	hint?: string;
	lines: readonly string[];
	onChange: (lines: string[]) => void;
}) => {
	const [text, setText] = useState(props.lines.join("\n"));

	return (
		<Field label={props.label} {...(props.hint ? { hint: props.hint } : {})}>
			<textarea
				rows={Math.max(2, props.lines.length + 1)}
				value={text}
				onChange={(event) => {
					setText(event.target.value);
					props.onChange(linesOf(event.target.value));
				}}
				className={AREA}
			/>
		</Field>
	);
};

// A titled block of the brief card.
export const Block = (props: { title: string; children: ReactNode }) => (
	<section className="flex flex-col gap-2 border-t border-border pt-3">
		<h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
			{props.title}
		</h3>
		{props.children}
	</section>
);
