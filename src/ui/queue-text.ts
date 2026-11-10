// What a card and the panel say about a task that waits in the queue of To start (ADR 0059): its place and why it
// has not started yet, `#2 · waits for a free slot (2 of 2 running in TPOPS)`; no place for a task a person held.
export const queueLine = (queue: {
	position: number | null;
	reason: string;
}) =>
	queue.position === null
		? queue.reason
		: `#${queue.position} · ${queue.reason}`;
