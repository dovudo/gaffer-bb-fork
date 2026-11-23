import { CONTROL_BOX } from "./button.js";

// The toolbar's counters («Needs you: N», «Review: N», «Questions: N»): the same box as a button, coloured when
// there is something to count, filled while its filter is on.
export enum PillTone {
	Amber = "amber",
	Blue = "blue",
	Sky = "sky",
}

const ACTIVE: Readonly<Record<PillTone, { line: string; fill: string }>> = {
	[PillTone.Amber]: {
		line: "border-amber-400/70 text-amber-500",
		fill: "bg-amber-400/20",
	},
	[PillTone.Blue]: {
		line: "border-blue-400/70 text-blue-500",
		fill: "bg-blue-400/20",
	},
	[PillTone.Sky]: {
		line: "border-sky-400/70 text-sky-500",
		fill: "bg-sky-400/20",
	},
};

export const pillClass = (tone: PillTone, count: number, pressed: boolean) =>
	`${CONTROL_BOX} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
		count > 0 ? ACTIVE[tone].line : "border-border text-muted-foreground"
	} ${pressed ? ACTIVE[tone].fill : "bg-transparent"}`;
