// A question travels in the task's data, a comment, the reason on the card and a push: a runaway agent (or
// hostile text it was fed) must not make those arbitrarily long. Longer text is cut and says so.
export const MAX_QUESTION = 2000;

export const clipQuestion = (text: string, limit = MAX_QUESTION): string => {
	if (text.length <= limit) {
		return text;
	}

	return `${text.slice(0, limit)}… [truncated: ${text.length - limit} chars]`;
};
