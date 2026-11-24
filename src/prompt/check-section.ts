// The task text's own «Проверка» section (imported Linear tasks carry one), or null: the lines under a heading
// or a line that is just «Проверка» / «Check», up to the next heading, cut to LIMIT characters.
const LIMIT = 1500;
const HEADING =
	/^\s*(?:#{1,6}\s*)?(?:\*\*)?(?:проверка|check|how to check)\s*:?\s*(?:\*\*)?\s*:?\s*$/i;
const NEXT = /^\s*(?:#{1,6}\s+\S|\*\*[^*]+\*\*\s*:?\s*$)/;

export const checkSectionOf = (description: string): string | null => {
	const lines = description.split(/\r?\n/);
	const start = lines.findIndex((line) => HEADING.test(line));

	if (start < 0) {
		return null;
	}

	const rest = lines.slice(start + 1);
	const end = rest.findIndex((line) => NEXT.test(line));
	const text = (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();

	return text === "" ? null : text.slice(0, LIMIT);
};
