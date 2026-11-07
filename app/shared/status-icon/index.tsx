import { iconColumn } from "../../../src/ui/index.js";
import { glyph } from "./glyph.js";
import { COLUMN_TONE } from "./tone.js";

const MUTED_RING = <circle cx="7" cy="7" r="5.5" />;

// Linear-style status glyph: a ring that fills as the task moves through the flow. Draws
// glyph(iconColumn(icon)) in COLUMN_TONE of that column, or a muted ring for an unknown icon name (ADR 0022).
export const StatusIcon = (props: { icon: string; title: string }) => {
	const column = iconColumn(props.icon);

	return (
		<svg
			role="img"
			aria-label={props.title}
			viewBox="0 0 14 14"
			className={`size-3.5 shrink-0 ${column ? COLUMN_TONE[column] : "text-muted-foreground/70"}`}
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<title>{props.title}</title>
			{column ? glyph(column) : MUTED_RING}
		</svg>
	);
};
