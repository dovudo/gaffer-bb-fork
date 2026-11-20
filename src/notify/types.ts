// The plugin setting `notify` (ADR 0045): which stage entries push a notification.
export enum NotifyMode {
	Attention = "attention",
	All = "all",
	Off = "off",
}

// What the owner is asked about a stop, as the push words it (ADR 0074): the brief's question, the label of the
// option it recommends and its `now`, or the stop's own wording without a recommendation.
export type Ask = {
	question: string;
	recommended: string | null;
	now: string | null;
};

// The ask of a stop and whether it is the final one: false while the brief of this stop is still being written,
// so the notifier may wait for it (BRIEF_WAIT_MS) before it sends the stop's own wording.
export type AskOf = { ask: Ask; final: boolean };

// One stage entry waiting to be announced.
export type Pending = {
	taskId: string;
	key: string;
	title: string;
	stage: string;
	// How the stage is worded (finishes "<KEY>: …") and whether a person is expected to act.
	label: string;
	waits: boolean;
	reason: string | null;
	enteredAt: number;
	// The brief's ask (or the stop's wording) when the plugin reads one; absent words the stage's label.
	ask?: Ask | undefined;
};

export type Message = { title: string; body: string };

// Delivers one notification; rejects when bb could not (the notifier logs it and goes on).
export type Send = (message: Message) => Promise<void>;
