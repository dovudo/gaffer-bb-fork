import { plural } from "./plural.js";
import type { Ask, Message, Pending } from "./types.js";

// bb's push cuts the title to 80 characters and the body to 180 (the push-notifications skill).
export const TITLE_LIMIT = 80;
export const BODY_LIMIT = 180;
const LINE_LIMIT = 90;
export const BOARD = "/plugins/gaffer-bb";

export const taskLink = (key: string) =>
	`${BOARD}/task/${encodeURIComponent(key)}`;

export const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

// Cuts text that keeps its line breaks.
export const cut = (text: string, limit: number) =>
	text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;

export const clip = (text: string, limit: number) => cut(oneLine(text), limit);

const SENTENCE = /^[\s\S]*?[.!?…](?=\s|$)/;

export const firstSentence = (text: string) =>
	oneLine(text).match(SENTENCE)?.[0] ?? oneLine(text);

// What the task waits for without a brief: its own reason when it has one (needs_human), else the stage's label.
export const waitingFor = (entry: Pending) =>
	entry.reason ? oneLine(entry.reason) : entry.label;

const askOf = (entry: Pending): Ask =>
	entry.ask ?? { question: waitingFor(entry), recommended: null, now: null };

// "Рекомендую: <option>. <first sentence of now>", or the task's title when nothing is recommended.
const bodyOf = (entry: Pending, ask: Ask) => {
	if (!ask.recommended) {
		return clip(entry.title, BODY_LIMIT);
	}

	const said = `Рекомендую: ${oneLine(ask.recommended).replace(/[.!?…]+$/, "")}.`;

	return clip(ask.now ? `${said} ${firstSentence(ask.now)}` : said, BODY_LIMIT);
};

// One entry (ADR 0074): "<KEY>: <question>" and what is recommended. A stage that only reports (done, under
// notify=all) says the label.
const single = (entry: Pending): Message => {
	const ask = askOf(entry);

	return {
		title: clip(
			`${entry.key}: ${entry.waits ? ask.question : entry.label}`,
			TITLE_LIMIT,
		),
		body: entry.waits ? bodyOf(entry, ask) : clip(entry.title, BODY_LIMIT),
	};
};

// One line of a list: "<KEY>: <question> → <recommended>".
export const lineOf = (key: string, ask: Ask) =>
	clip(
		ask.recommended
			? `${key}: ${ask.question} → ${ask.recommended}`
			: `${key}: ${ask.question}`,
		LINE_LIMIT,
	);

// Several entries that piled up inside the window: one message, one line each.
const summary = (entries: Pending[]): Message => {
	const count = entries.length;
	const words = plural(count, "задача", "задачи", "задач");

	return {
		title: entries.every((entry) => entry.waits)
			? `Ждут вас: ${count} ${words}`
			: `Gaffer: ${count} ${words} — посмотрите`,
		body: cut(
			entries
				.map((entry) =>
					entry.waits
						? lineOf(entry.key, askOf(entry))
						: `${entry.key}: ${entry.label}`,
				)
				.join("\n"),
			BODY_LIMIT,
		),
	};
};

export const messageOf = (entries: Pending[]): Message =>
	entries.length === 1 && entries[0] ? single(entries[0]) : summary(entries);
