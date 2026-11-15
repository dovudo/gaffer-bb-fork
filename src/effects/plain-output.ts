// Terminal colour and cursor sequences (CSI and OSC) a check prints even into a pipe.
const ESCAPES =
	// biome-ignore lint/suspicious/noControlCharactersInRegex: the escape character is what is removed
	/\u001b\[[0-9;?]*[ -/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|\u001b[@-Z\\-_]/g;

// Colour codes whose escape character a remote shell already dropped: `[31m`, `[1;32m`, `[0m`.
const ORPHANS = /\[\d{1,3}(?:;\d{1,3})*m/g;

// A command's output as plain text: no terminal escapes, no carriage returns.
export const plainOutput = (text: string): string =>
	text.replace(ESCAPES, "").replace(ORPHANS, "").replace(/\r\n?/g, "\n");

// The last whole lines of `text` that fit in `max` characters; a single longer line is cut from the left.
export const tailLines = (text: string, max: number): string => {
	const trimmed = text.trim();

	if (trimmed.length <= max) {
		return trimmed;
	}

	const tail = trimmed.slice(-max);
	const firstBreak = tail.indexOf("\n");

	return firstBreak === -1 ? tail : tail.slice(firstBreak + 1);
};
