// The plugin setting `notify` (ADR 0045): which stage entries push a notification.
export enum NotifyMode {
	Attention = "attention",
	All = "all",
	Off = "off",
}

// One stage entry waiting to be announced.
export type Pending = {
	taskId: string;
	key: string;
	title: string;
	stage: string;
	// How the stage is worded (finishes "<KEY> is waiting for you: …") and whether a person is expected to act.
	label: string;
	waits: boolean;
	reason: string | null;
	enteredAt: number;
};

export type Message = { title: string; body: string };

// Delivers one notification; rejects when bb could not (the notifier logs it and goes on).
export type Send = (message: Message) => Promise<void>;
