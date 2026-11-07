export const formatIssue = (
	path: readonly PropertyKey[],
	message: string,
): string =>
	`${path.length === 0 ? "spec" : path.map(String).join(".")}: ${message}`;
