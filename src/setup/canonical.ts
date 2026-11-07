const sorted = (value: unknown): unknown => {
	if (Array.isArray(value)) {
		return value.map(sorted);
	}

	if (value === null || typeof value !== "object") {
		return value;
	}

	return Object.fromEntries(
		Object.entries(value)
			.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
			.map(([key, entry]) => [key, sorted(entry)]),
	);
};

// JSON with object keys sorted recursively and array order kept, so key order never counts as a change.
export const canonicalJson = (value: unknown): string =>
	JSON.stringify(sorted(value));
