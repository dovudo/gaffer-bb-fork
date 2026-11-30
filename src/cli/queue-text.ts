import type { Queue, QueueChoice, QueueItem } from "../focus/index.js";

const flags = (choice: QueueChoice, recommended: boolean) =>
	[
		recommended ? "recommended" : null,
		choice.confirm ? "needs --confirm" : null,
		choice.text ? "needs --text" : null,
		choice.open ? "task panel only" : null,
	].filter((flag) => flag !== null);

const choiceLine = (item: QueueItem, choice: QueueChoice) => {
	const marks = flags(choice, item.recommended === choice.n - 1);
	const tail = marks.length > 0 ? ` [${marks.join(", ")}]` : "";

	return `  ${choice.n}. ${choice.label}${choice.outcome ? ` — ${choice.outcome}` : ""}${tail}`;
};

const itemLines = (item: QueueItem) => [
	`${item.key} · ${item.project}${item.waited ? ` · ${item.waited}` : ""} · ${item.title}`,
	`  ${item.question}`,
	...item.choices.map((choice) => choiceLine(item, choice)),
];

// The queue as a short readable list: decisions, then start questions, each with its numbered choices.
export const queueText = (queue: Queue) => {
	const { decide, start } = queue.counts;

	if (queue.items.length === 0) {
		return "Nothing waits for you.";
	}

	return [
		`Waiting for you: ${decide} to decide, ${start} to start`,
		...queue.items.flatMap((item) => ["", ...itemLines(item)]),
		"",
		"Run one: bb gaffer-bb decide <KEY> <n> [--text …] [--confirm]",
	].join("\n");
};
