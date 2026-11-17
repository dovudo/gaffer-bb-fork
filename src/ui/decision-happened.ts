// "What happened" on the decision card: at most two short lines, from the agent's newest result.

export const MAX_HAPPENED = 2;

const MAX_LINE = 180;

// Comments that only repeat a question the card shows anyway (the queue's echo, a blocking ask, a stuck prompt).
const ECHO = /^(Agent question\b|Question #\d+ for the owner)/i;

export const clipLine = (text: string, max = MAX_LINE) => {
	const flat = text.replace(/\s+/g, " ").trim();

	return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
};

const plain = (text: string) =>
	text
		.replace(/\*\*|__|`/g, "")
		.replace(/^#+\s*/gm, "")
		.replace(/^\s*[-*•]\s+/gm, "");

// The first `count` sentences of a text, each clipped.
export const firstSentences = (text: string, count = MAX_HAPPENED) =>
	plain(text)
		.split(/\n+|(?<=[.!?])\s+/)
		.map((part) => part.trim())
		.filter((part) => part !== "")
		.slice(0, count)
		.map((part) => clipLine(part));

// The first one or two sentences of the newest agent comment that is not a question echo; empty without one.
export const happenedOf = (
	comments: readonly { actor: string; body: string }[],
): string[] => {
	const result = [...comments]
		.reverse()
		.find(
			(comment) => comment.actor === "agent" && !ECHO.test(comment.body.trim()),
		);

	return result ? firstSentences(result.body) : [];
};
