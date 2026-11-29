import { SyncStatus } from "../store/index.js";
import type { SyncDeps } from "./deps.js";
import { parseTeamProjects, priorityOf, projectForTeam } from "./mapping.js";
import { linkNamed, pendingIssue } from "./pending.js";
import { LINEAR_LABEL, type LinearIssue, SyncSource } from "./types.js";

const LINEAR = SyncSource.Linear;
const TITLE_LIMIT = 480;

export const taskTitle = (issue: LinearIssue) =>
	`${issue.identifier}: ${issue.title}`.slice(0, TITLE_LIMIT);

export const taskDescription = (issue: LinearIssue) => {
	const link = `Linear: [${issue.identifier}](${issue.url})`;

	return issue.description ? `${issue.description}\n\n${link}` : link;
};

// «В бэклог»: a backlog task in the project given, else the team's (mapping); the task carries the identifier.
// A task that already names the issue is linked instead (no duplicate).
export const acceptItem = async (
	deps: SyncDeps,
	identifier: string,
	projectId: string | null,
): Promise<{ identifier: string; key: string }> => {
	const issue = pendingIssue(deps, identifier);
	const named = linkNamed(deps, identifier);

	if (named) {
		return named;
	}

	const projects = deps.store.listProjects();
	const project =
		projectId === null
			? projectForTeam(
					issue.teamKey,
					parseTeamProjects(await deps.teamProjects()),
					projects,
				)
			: (projects.find(
					(item) => item.id === projectId && item.archivedAt === null,
				) ?? null);

	if (!project) {
		throw new Error(
			`Gaffer: выберите проект для ${identifier}: команда Linear ${issue.teamKey} не связана ни с одним проектом Gaffer`,
		);
	}

	const task = await deps.createTask({
		projectId: project.id,
		title: taskTitle(issue),
		description: taskDescription(issue),
		priority: priorityOf(issue.priority),
		labels: [LINEAR_LABEL],
	});

	deps.store.decideSyncItem(
		LINEAR,
		identifier,
		{ status: SyncStatus.Linked, taskId: task.id },
		deps.now(),
	);

	return { identifier, key: task.key };
};
