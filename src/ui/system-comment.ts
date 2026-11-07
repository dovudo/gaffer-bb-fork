import type { Actor, Tone } from "./types.js";

export interface SystemLine {
	text: string;
	actor: Actor;
	tone: Tone;
	/** The stage named by a `Gaffer: stage <x>` comment; history already shows it. */
	stage: string | null;
	/** The body after its first line, such as the output of a failed check. */
	rest: string | null;
}

/** A system comment this close to another event repeats it. */
export const SAME_MOMENT_MS = 15_000;

const PREFIX = "Gaffer: ";
const BY_YOU = / by You$/;
const GOOD = /\b(passed|merged?|resolved|approved?|ready)\b/i;
const BAD = /\b(failed|rejected|error|needs[ _]human|could not)\b/i;
const WARN = /\b(revert|reverted|rebuild|review|stopped|waiting|conflict)\b/i;

const toneOf = (text: string): Tone =>
	BAD.test(text)
		? "bad"
		: GOOD.test(text)
			? "good"
			: WARN.test(text)
				? "warn"
				: "neutral";

const capitalize = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

const split = (body: string) => {
	const [first = "", ...lines] = body.split("\n");
	const rest = lines.join("\n").trim();

	return { firstLine: first.trim(), rest: rest || null };
};

// A system comment as one feed line: the author prefix gone, the actor and tone read from the words.
export const systemLine = (body: string): SystemLine => {
	const { firstLine, rest } = split(body);

	if (BY_YOU.test(firstLine)) {
		const text = firstLine.replace(BY_YOU, "");

		return { text, actor: "you", tone: toneOf(text), stage: null, rest };
	}

	const text = firstLine.startsWith(PREFIX)
		? firstLine.slice(PREFIX.length)
		: firstLine;
	const stage = text.startsWith("stage ") ? text.slice("stage ".length) : null;

	return {
		text: stage ? `Stage ${stage.replaceAll("_", " ")}` : capitalize(text),
		actor: "gaffer",
		tone: toneOf(text),
		stage,
		rest,
	};
};
