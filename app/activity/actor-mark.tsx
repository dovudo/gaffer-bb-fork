import type { ActivityRow, Tone } from "../../src/ui/index.js";
import { TONE_DOT } from "../shared/index.js";

export const ToneDot = (props: { tone: Tone }) => (
	<span className={`size-1.5 shrink-0 rounded-full ${TONE_DOT[props.tone]}`} />
);

// The person's actions carry "You", agent comments "Agent"; Gaffer's lines no mark.
export const ActorMark = (props: { row: ActivityRow }) =>
	props.row.actor === "gaffer" ? null : (
		<span
			className={`shrink-0 rounded px-1 text-[10px] font-medium uppercase ${props.row.actor === "agent" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}
		>
			{props.row.actor === "agent" ? "Agent" : "You"}
		</span>
	);
