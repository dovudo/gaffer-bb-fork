// An issue identifier as a word in a task's text: TRA-123 (any case), not XTRA-123 or TRA-1234.
const IDENTIFIER =
	/(?<![A-Za-z0-9])([A-Za-z][A-Za-z0-9]{0,9}-\d+)(?![A-Za-z0-9])/g;

export const identifiersIn = (text: string): string[] =>
	[...text.matchAll(IDENTIFIER)].flatMap((match) =>
		match[1] ? [match[1].toUpperCase()] : [],
	);

// Every identifier named in a task's title or description, to the first task (in the given order) naming it.
export const tasksByIdentifier = (
	tasks: readonly { id: string; title: string; description: string }[],
): Map<string, string> => {
	const found = new Map<string, string>();

	for (const task of tasks) {
		for (const identifier of identifiersIn(
			`${task.title}\n${task.description}`,
		)) {
			if (!found.has(identifier)) {
				found.set(identifier, task.id);
			}
		}
	}

	return found;
};
