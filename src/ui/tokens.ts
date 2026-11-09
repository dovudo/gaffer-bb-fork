// A token count as the board shows it: 950, 12.3k, 1.2M.
export const formatTokens = (count: number): string => {
	if (count < 1000) {
		return String(count);
	}

	if (count < 1_000_000) {
		return `${(count / 1000).toFixed(count < 100_000 ? 1 : 0).replace(/\.0$/, "")}k`;
	}

	return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
};

// The new limit typed into the "continue" box: a whole number above what is used, else the reason it is not.
export const newLimitIssue = (text: string, used: number): string | null => {
	const value = text.trim();

	if (!/^\d+$/.test(value)) {
		return "Enter a whole number of tokens";
	}

	return Number(value) > used
		? null
		: `The limit must be above ${used} tokens already used`;
};
