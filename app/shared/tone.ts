import type { Tone } from "../../src/ui/index.js";

/** Colour of the tone dot of a feed event, shared by the task feed and the activity view. */
export const TONE_DOT: Record<Tone, string> = {
	neutral: "bg-muted-foreground/50",
	good: "bg-emerald-500",
	warn: "bg-amber-400",
	bad: "bg-destructive",
};
