import { type Priority, SyncStatus } from "../store/index.js";
import type { SyncDeps } from "./deps.js";
import { issueOfRow, previewOf } from "./item.js";
import { parseTeamProjects, priorityOf, projectForTeam } from "./mapping.js";
import type { SyncRecord } from "./record.js";
import { isClosedState, SyncSource } from "./types.js";

export type InboxItem = {
	source: SyncSource;
	identifier: string;
	url: string;
	title: string;
	// The issue's description, cut for a preview (PREVIEW_LIMIT); "" when it has none.
	description: string;
	stateName: string;
	stateType: string;
	priority: Priority;
	// When the issue was made in the source (epoch ms).
	createdAt: number;
	teamKey: string;
	// Where «В бэклог» puts it; null: the owner picks a project.
	project: { id: string; prefix: string } | null;
};

export type Inbox = {
	items: InboxItem[];
	last: SyncRecord | null;
	running: boolean;
};

// The suggestions waiting in the Inbox, newest issue first, each with the project it would go to.
export const inboxItems = async (deps: SyncDeps): Promise<InboxItem[]> => {
	const mapping = parseTeamProjects(await deps.teamProjects());
	const projects = deps.store.listProjects();

	return deps.store
		.listSyncByStatus(SyncStatus.Pending)
		.flatMap((row) => {
			const issue = issueOfRow(row);

			if (
				row.source !== SyncSource.Linear ||
				!issue ||
				isClosedState(issue.stateType)
			) {
				return [];
			}

			const project = projectForTeam(issue.teamKey, mapping, projects);

			return [
				{
					source: SyncSource.Linear,
					identifier: issue.identifier,
					url: issue.url,
					title: issue.title,
					description: previewOf(issue.description),
					stateName: issue.stateName,
					stateType: issue.stateType,
					priority: priorityOf(issue.priority),
					createdAt: issue.createdAt,
					teamKey: issue.teamKey,
					project: project ? { id: project.id, prefix: project.prefix } : null,
				},
			];
		})
		.sort((left, right) => right.createdAt - left.createdAt);
};
