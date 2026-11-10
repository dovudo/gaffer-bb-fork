// Task key prefixes: uppercase letters and digits, a letter first, at most 10.
export const PREFIX_PATTERN = /^[A-Z][A-Z0-9]{0,9}$/;

// A prefix from a project name; null when the name has no usable letters or digits.
export const derivePrefixOf = (name: string): string | null => {
	const letters = name.toUpperCase().replace(/[^A-Z0-9]/gu, "");
	const prefix = (/^[A-Z]/u.test(letters) ? letters : `P${letters}`).slice(
		0,
		10,
	);

	return prefix === "P" ? null : prefix;
};
