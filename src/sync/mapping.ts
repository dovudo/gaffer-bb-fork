import { Priority } from "../store/index.js";

// The plugin setting's default: Linear team TRA goes to the Gaffer project TP.
export const DEFAULT_TEAM_PROJECTS = "TRA=TP";

// `TEAM=PREFIX` pairs, one per line or comma separated; a malformed pair is skipped.
export const parseTeamProjects = (text: string | null | undefined) =>
	new Map(
		(text ?? "").split(/[\n,]/).flatMap((pair) => {
			const [team, prefix] = pair
				.split("=")
				.map((part) => part.trim().toUpperCase());

			return team && prefix ? [[team, prefix] as const] : [];
		}),
	);

type ProjectRef = { id: string; prefix: string; archivedAt: string | null };

// The Gaffer project a team's issues go to: the setting's, else a project with the team's key as its prefix;
// archived projects never. Null: the owner picks one when accepting.
export const projectForTeam = <Project extends ProjectRef>(
	teamKey: string,
	mapping: ReadonlyMap<string, string>,
	projects: readonly Project[],
): Project | null => {
	const open = projects.filter((project) => project.archivedAt === null);
	const prefix = mapping.get(teamKey.toUpperCase()) ?? teamKey.toUpperCase();

	return open.find((project) => project.prefix === prefix) ?? null;
};

const PRIORITIES = [
	Priority.None,
	Priority.Urgent,
	Priority.High,
	Priority.Medium,
	Priority.Low,
];

// Linear's 0 none, 1 urgent, 2 high, 3 medium, 4 low.
export const priorityOf = (linear: number): Priority =>
	PRIORITIES[linear] ?? Priority.None;
