import type { Message, Pending } from "./types.js";

const BODY_LIMIT = 180;
export const BOARD = "/plugins/gaffer-bb";

export const taskLink = (key: string) =>
	`${BOARD}/task/${encodeURIComponent(key)}`;

const clip = (text: string, limit: number) =>
	text.length <= limit ? text : `${text.slice(0, limit - 1)}…`;

const TITLE_LIMIT = 120;

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

// What the task waits for: its own reason when it has one (needs_human), else the stage's label.
export const waitingFor = (entry: Pending) =>
	entry.reason ? oneLine(entry.reason) : entry.label;

// One entry: "<KEY> is waiting for you: <reason or stage>", the task title and the link in the body.
// A stage that only reports (done, under notify=all) drops the "waits" wording.
const single = (entry: Pending): Message => ({
	title: entry.waits
		? `${entry.key} is waiting for you: ${clip(waitingFor(entry), TITLE_LIMIT)}`
		: `${entry.key}: ${clip(waitingFor(entry), TITLE_LIMIT)}`,
	body: clip(`${oneLine(entry.title)} · ${taskLink(entry.key)}`, BODY_LIMIT),
});

// Several entries that piled up inside the window: one message, the link to the board.
const summary = (entries: Pending[]): Message => {
	const list = entries
		.map((entry) => `${entry.key} (${clip(waitingFor(entry), 40)})`)
		.join(", ");

	return {
		title: entries.every((entry) => entry.waits)
			? `${entries.length} task(s) waiting for you`
			: `${entries.length} task(s) need attention`,
		body: clip(`${BOARD}/all/board · ${list}`, BODY_LIMIT),
	};
};

export const messageOf = (entries: Pending[]): Message =>
	entries.length === 1 && entries[0] ? single(entries[0]) : summary(entries);
