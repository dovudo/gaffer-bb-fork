// Where «В бэклог» would put a suggestion of the Inbox (ADR 0073): the project picked above the rows, else the
// one its Linear team maps to. Null: neither, so the owner has to pick one.
export const inboxTarget = (
	item: { project: { id: string; prefix: string } | null },
	projectId: string | null,
	projects: readonly { id: string; prefix: string }[],
): string | null => {
	if (projectId === null) {
		return item.project?.prefix ?? null;
	}

	return projects.find((project) => project.id === projectId)?.prefix ?? null;
};
