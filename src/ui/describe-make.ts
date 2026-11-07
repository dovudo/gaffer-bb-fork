import type { Actor, TimelineItem, Tone } from "./types.js";

export type Described = Omit<TimelineItem, "at">;

export const short = (value: string | null | undefined) =>
	value ? value.slice(0, 12) : null;

export const make = (
	title: string,
	actor: Actor,
	tone: Tone,
	detail: string | null,
	runId: string | null = null,
	threadId: string | null = null,
): Described => ({ title, actor, tone, detail, runId, threadId });
