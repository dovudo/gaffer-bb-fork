// A refusal or failure as one plain sentence with what to do next, for the error line next to a control.
// The server's own sentence stays when it already says what to do.
const STALE =
	"The task changed while you were deciding, so nothing ran. Check its current state and try again.";
// Gaffer did not answer at all: the toolbar keeps it as its red dot, not a toast.
export const OFFLINE =
	"Gaffer did not answer. Check that the Gaffer plugin is running, then try again.";

const RULES: readonly [RegExp, (match: RegExpMatchArray) => string][] = [
	[/rejected \(stale\)|stale version|version conflict/i, () => STALE],
	[/failed to fetch|network|timed? ?out|ECONN|socket hang up/i, () => OFFLINE],
	[
		/^(.+) is not allowed in (\S+)$/,
		(match) =>
			`${match[1]} is not available while the task is in ${match[2]}. The panel shows the actions it has now.`,
	],
	[
		/^(.+) is not allowed here$/,
		(match) =>
			`${match[1]} is not available in the task's current stage. The panel shows the actions it has now.`,
	],
];

const sentence = (text: string) => (/[.!?…)]$/.test(text) ? text : `${text}.`);

// Drops the "Error: " and "Gaffer: " prefixes, then rewrites the known technical refusals.
export const plainError = (message: string): string => {
	const text = message
		.trim()
		.replace(/^(Error:\s*)+/, "")
		.replace(/^Gaffer: /, "")
		.trim();

	if (text === "") {
		return "Something went wrong. Try again.";
	}

	for (const [pattern, rewrite] of RULES) {
		const match = text.match(pattern);

		if (match) {
			return rewrite(match);
		}
	}

	const first = text.charAt(0).toUpperCase() + text.slice(1);

	return sentence(first);
};
