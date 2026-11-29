import type { Column, Priority, TaskDetail } from "../board/ui.js";

export interface Filters {
	text: string;
	priority: string;
	label: string;
	hideClosed: boolean;
	epic: string | null;
	// Tracker ids the "all projects" board is narrowed to; empty shows every project.
	projects: readonly string[];
	// Only the cards that wait on a person (needsYou).
	attention: boolean;
	// Only the cards with a question that waits for the owner (ADR 0057).
	questions: boolean;
	// Only the finished results that wait for the owner's verdict (inReview, ADR 0082).
	review: boolean;
}

export type FilterKind =
	| "priority"
	| "label"
	| "hideClosed"
	| "epic"
	| "project"
	| "attention"
	| "questions"
	| "review";

export interface ActiveChip {
	kind: FilterKind;
	value: string;
}

export interface FilterRow {
	key: string;
	// The task's own project; absent rows pass any project filter.
	tracker?: string;
	title: string;
	column: Column;
	// What Hide closed tests: the stage ids done and canceled.
	stage: string;
	// The stage waits on a person (server-side, by the task's pin).
	attention: boolean;
	// The stage's review actions when it is a Review stage (ADR 0082); absent everywhere else.
	review?: unknown;
	// Questions to the owner that wait on this card (ADR 0057); absent from an older server.
	openQuestions?: number | undefined;
	priority: Priority | string;
	labels: readonly string[];
	epic?: string | undefined;
}

export interface KeyedRow {
	key: string;
	version: number;
	status: string;
}

export interface Point {
	x: number;
	y: number;
}

export type View = "focus" | "list" | "board" | "activity";

export interface Route {
	trackerId: string | null;
	view: View | null;
	taskKey: string | null;
}

export type Actor = "gaffer" | "you" | "agent";
export type Tone = "neutral" | "good" | "warn" | "bad";

export interface ActivityRow {
	taskKey: string;
	title: string;
	at: number;
	actor: Actor;
	text: string;
	tone: Tone;
	/** A person's or agent's comment, not Gaffer's bookkeeping. */
	comment: boolean;
	/** First row of a run of one task's rows. */
	firstOfRun: boolean;
}

export interface RawEvent {
	at: number;
	event: string;
	detail: string | null;
}

export interface TimelineItem {
	at: number;
	title: string;
	actor: Actor;
	tone: Tone;
	detail: string | null;
	runId: string | null;
	threadId: string | null;
}

export interface TimelineGroup {
	attempt: number;
	items: TimelineItem[];
	threadId: string | null;
}

export interface AttemptMark {
	attempt: number;
	opens: boolean;
	rebuildFailure: boolean;
}

export type FeedCommentActor = TaskDetail["comments"][number]["actor"];

export interface FeedComment {
	id: string;
	body: string;
	createdAt: number;
	actor?: FeedCommentActor;
}

export interface FeedTaskEvent {
	at: number;
	kind: string;
	payload: unknown;
}

export type FeedItem<Comment extends FeedComment = FeedComment> =
	| { kind: "comment"; at: number; comment: Comment }
	| {
			kind: "event";
			at: number;
			text: string;
			tone: Tone;
			actor: Actor;
			detail?: string;
	  };

export type Inline =
	| { kind: "text"; text: string }
	| { kind: "bold"; children: Inline[] }
	| { kind: "italic"; children: Inline[] }
	| { kind: "code"; text: string }
	| { kind: "link"; label: string; href: string }
	| { kind: "thread"; label: string; threadId: string }
	| { kind: "task"; key: string };

export type Block =
	| { kind: "paragraph"; inline: Inline[] }
	| { kind: "heading"; inline: Inline[] }
	| { kind: "list"; ordered: boolean; items: Inline[][] }
	| { kind: "code"; text: string };

export interface NowHintInput {
	// kanbanColumnOf(detail); a custom stage (undefined) has no hint.
	column: Column | undefined;
	phase?: string | null;
	attempt?: number | null;
	stopping?: boolean;
	blockedBy?: readonly string[];
}
